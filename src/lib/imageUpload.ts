export type StorageBucket = 'product-images' | 'payment-logos' | 'payment-proofs' | 'brand-logos';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_SOURCE_BYTES = 12 * 1024 * 1024; // 12 MB raw before optimization

export interface UploadResult {
  id: number;
  bucket: StorageBucket;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export function validateImageFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const validExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  if (!ALLOWED_TYPES.has(mime) && !validExt) {
    return 'Unsupported format. Please upload JPG, JPEG, PNG, or WEBP images.';
  }
  if (file.size > MAX_SOURCE_BYTES) {
    return 'File is too large. Please select an image under 12 MB.';
  }
  return null;
}

export async function optimizeImageToDataUrl(
  file: File,
  bucket: StorageBucket,
): Promise<{ dataUrl: string; mimeType: string; filename: string; sizeBytes: number }> {
  const maxDim =
    bucket === 'payment-logos' || bucket === 'brand-logos'
      ? 400
      : bucket === 'payment-proofs'
        ? 1600
        : 1200;
  const quality = bucket === 'payment-logos' || bucket === 'brand-logos' ? 0.9 : 0.82;
  const keepPng =
    (bucket === 'payment-logos' || bucket === 'brand-logos') && file.type === 'image/png';

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = objectUrl;
    });

    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported in this browser.');

    if (!keepPng) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let targetMime = keepPng ? 'image/png' : 'image/webp';
    let dataUrl = canvas.toDataURL(targetMime, keepPng ? undefined : quality);
    if (!keepPng && !dataUrl.startsWith('data:image/webp')) {
      targetMime = 'image/jpeg';
      dataUrl = canvas.toDataURL(targetMime, quality);
    }

    // Approximate byte length of base64 payload
    const base64Part = dataUrl.split(',')[1] ?? '';
    const sizeBytes = Math.floor((base64Part.length * 3) / 4);
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48) || 'image';
    const ext = targetMime === 'image/png' ? 'png' : targetMime === 'image/webp' ? 'webp' : 'jpg';

    return {
      dataUrl,
      mimeType: targetMime,
      filename: `${baseName}.${ext}`,
      sizeBytes,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadImageAsset(params: {
  file: File;
  bucket: StorageBucket;
  authToken?: string | null;
  onProgress?: (percent: number) => void;
}): Promise<UploadResult> {
  const err = validateImageFile(params.file);
  if (err) throw new Error(err);

  params.onProgress?.(10);
  const optimized = await optimizeImageToDataUrl(params.file, params.bucket);
  params.onProgress?.(30);

  return await new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/uploads/${params.bucket}`);
    xhr.setRequestHeader('Content-Type', 'application/json');
    if (params.authToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${params.authToken}`);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        const pct = 30 + Math.round((evt.loaded / evt.total) * 65);
        params.onProgress?.(Math.min(95, pct));
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && json.url) {
          params.onProgress?.(100);
          resolve(json as UploadResult);
        } else {
          reject(new Error(json.error || `Upload failed (HTTP ${xhr.status}).`));
        }
      } catch {
        reject(new Error('Invalid server response during upload.'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading image.'));

    xhr.send(
      JSON.stringify({
        filename: optimized.filename,
        mimeType: optimized.mimeType,
        dataUrl: optimized.dataUrl,
      }),
    );
  });
}
