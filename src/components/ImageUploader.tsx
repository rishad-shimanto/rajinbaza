import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ImagePlus,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import {
  uploadImageAsset,
  validateImageFile,
  type StorageBucket,
} from '../lib/imageUpload.ts';

export interface UploadedImageItem {
  url: string;
  altText?: string;
  isThumbnail?: boolean;
  isFeatured?: boolean;
  sortOrder?: number;
}

interface GalleryUploaderProps {
  bucket?: StorageBucket;
  images: UploadedImageItem[];
  onChange: (next: UploadedImageItem[]) => void;
  defaultAlt?: string;
  label?: string;
  helperText?: string;
}

export const ProductImageGalleryUploader: React.FC<GalleryUploaderProps> = ({
  bucket = 'product-images',
  images,
  onChange,
  defaultAlt = 'Product image',
  label = 'Product Images',
  helperText = 'Drag & drop or choose JPG, JPEG, PNG, or WEBP files. Images are automatically optimized and saved permanently.',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progressMap, setProgressMap] = useState<Array<{ id: string; name: string; pct: number }>>(
    [],
  );
  const [errors, setErrors] = useState<string[]>([]);

  const getToken = async () => {
    await auth.authStateReady();
    return auth.currentUser ? await auth.currentUser.getIdToken() : null;
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    setErrors([]);

    const newErrors: string[] = [];
    const token = await getToken();
    const uploaded: UploadedImageItem[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const validationError = validateImageFile(file);
      if (validationError) {
        newErrors.push(`${file.name}: ${validationError}`);
        continue;
      }

      const trackId = `${Date.now()}-${i}-${file.name}`;
      setProgressMap((prev) => [...prev, { id: trackId, name: file.name, pct: 5 }]);

      try {
        const result = await uploadImageAsset({
          file,
          bucket,
          authToken: token,
          onProgress: (pct) => {
            setProgressMap((prev) =>
              prev.map((item) => (item.id === trackId ? { ...item, pct } : item)),
            );
          },
        });
        uploaded.push({
          url: result.url,
          altText: defaultAlt,
          isThumbnail: false,
          isFeatured: false,
        });
      } catch (err) {
        newErrors.push(
          `${file.name}: ${err instanceof Error ? err.message : 'Upload failed.'}`,
        );
      } finally {
        setProgressMap((prev) => prev.filter((item) => item.id !== trackId));
      }
    }

    if (newErrors.length) setErrors(newErrors);

    if (uploaded.length) {
      const merged = [...images, ...uploaded].map((img, idx) => ({
        ...img,
        sortOrder: idx,
      }));
      if (!merged.some((img) => img.isThumbnail)) {
        merged[0].isThumbnail = true;
      }
      onChange(merged);
    }
  };

  const handleReplace = async (file: File | undefined, idx: number) => {
    if (!file) return;
    setErrors([]);
    const validationError = validateImageFile(file);
    if (validationError) {
      setErrors([`${file.name}: ${validationError}`]);
      return;
    }

    const trackId = `replace-${Date.now()}`;
    setProgressMap([{ id: trackId, name: `Replacing image ${idx + 1}`, pct: 5 }]);
    try {
      const token = await getToken();
      const result = await uploadImageAsset({
        file,
        bucket,
        authToken: token,
        onProgress: (pct) => {
          setProgressMap([{ id: trackId, name: `Replacing image ${idx + 1}`, pct }]);
        },
      });
      onChange(
        images.map((img, i) => (i === idx ? { ...img, url: result.url } : img)),
      );
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Could not replace image.']);
    } finally {
      setProgressMap([]);
      setReplaceIndex(null);
    }
  };

  const setThumbnail = (idx: number) => {
    onChange(images.map((img, i) => ({ ...img, isThumbnail: i === idx })));
  };

  const toggleFeatured = (idx: number) => {
    onChange(
      images.map((img, i) =>
        i === idx ? { ...img, isFeatured: !img.isFeatured } : img,
      ),
    );
  };

  const removeImage = (idx: number) => {
    const next = images.filter((_, i) => i !== idx).map((img, i) => ({ ...img, sortOrder: i }));
    if (next.length > 0 && !next.some((img) => img.isThumbnail)) {
      next[0].isThumbnail = true;
    }
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[#16211A]">{label}</label>
        <span className="text-[11px] text-[#526157]">
          {images.length} image{images.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            void handleFiles(e.dataTransfer.files);
          }
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
          isDragging
            ? 'border-[#14532D] bg-[#F0FDF4]'
            : 'border-[#CBD5CE] bg-[#F7F9F7] hover:border-[#14532D] hover:bg-[#F0FDF4]/60'
        }`}
      >
        <UploadCloud className="w-7 h-7 mx-auto text-[#14532D] mb-1.5" />
        <p className="text-xs font-semibold text-[#16211A]">
          Click to upload or drag &amp; drop product images
        </p>
        <p className="text-[11px] text-[#526157] mt-1">{helperText}</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/jpg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && replaceIndex !== null) {
            void handleReplace(f, replaceIndex);
          }
          e.target.value = '';
        }}
      />

      {/* Upload Progress Bars */}
      {progressMap.length > 0 && (
        <div className="space-y-2">
          {progressMap.map((p) => (
            <div key={p.id} className="bg-white border border-[#E1E8E3] rounded-lg p-2.5">
              <div className="flex justify-between text-[11px] text-[#16211A] mb-1">
                <span className="truncate font-medium">{p.name}</span>
                <span className="font-mono">{p.pct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#EFF3F0] overflow-hidden">
                <div
                  className="h-full bg-[#14532D] transition-all duration-150"
                  style={{ width: `${p.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Errors */}
      {errors.length > 0 && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 space-y-1 text-xs text-red-800">
          {errors.map((err, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      {/* Preview Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {images.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className={`rounded-xl border overflow-hidden bg-white ${
                img.isThumbnail ? 'border-[#14532D] ring-1 ring-[#14532D]' : 'border-[#E1E8E3]'
              }`}
            >
              <div className="relative aspect-[4/3] bg-[#EFF3F0]">
                <img
                  src={img.url}
                  alt={img.altText || `Preview ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                {img.isThumbnail && (
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#14532D] text-white text-[10px] font-semibold">
                    Thumbnail
                  </span>
                )}
                {img.isFeatured && (
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-semibold">
                    Featured
                  </span>
                )}
              </div>
              <div className="p-2 flex flex-wrap gap-1 justify-between items-center bg-[#F7F9F7]">
                <div className="flex gap-1">
                  <button
                    type="button"
                    title="Set as Thumbnail"
                    onClick={() => setThumbnail(idx)}
                    className={`p-1 rounded border text-[10px] cursor-pointer ${
                      img.isThumbnail
                        ? 'bg-[#14532D] text-white border-[#14532D]'
                        : 'bg-white text-[#526157] border-[#E1E8E3] hover:text-[#14532D]'
                    }`}
                  >
                    <Star className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Toggle Featured Image"
                    onClick={() => toggleFeatured(idx)}
                    className={`p-1 rounded border text-[10px] cursor-pointer ${
                      img.isFeatured
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-white text-[#526157] border-[#E1E8E3] hover:text-amber-600'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    title="Replace image"
                    onClick={() => {
                      setReplaceIndex(idx);
                      replaceInputRef.current?.click();
                    }}
                    className="p-1 rounded border border-[#E1E8E3] bg-white text-[#526157] hover:text-[#14532D] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Delete image"
                    onClick={() => removeImage(idx)}
                    className="p-1 rounded border border-[#E1E8E3] bg-white text-[#526157] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface SingleImageUploaderProps {
  bucket: StorageBucket;
  value: string;
  onChange: (url: string) => void;
  requireAuthToken?: boolean;
  label?: string;
  placeholder?: string;
  previewClassName?: string;
  compact?: boolean;
}

export const SingleImageUploader: React.FC<SingleImageUploaderProps> = ({
  bucket,
  value,
  onChange,
  requireAuthToken = true,
  label,
  placeholder = 'Upload JPG, PNG, or WEBP',
  previewClassName = 'h-16 w-24 object-contain bg-[#F7F9F7] rounded-lg border border-[#E1E8E3]',
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    const err = validateImageFile(file);
    if (err) {
      setError(err);
      return;
    }
    setPct(5);
    try {
      let token: string | null = null;
      if (requireAuthToken) {
        await auth.authStateReady();
        token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      }
      const res = await uploadImageAsset({
        file,
        bucket,
        authToken: token,
        onProgress: (p) => setPct(p),
      });
      onChange(res.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setPct(null);
    }
  };

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-[#526157]">{label}</label>}
      <div className={`flex flex-wrap items-center gap-2.5 ${compact ? '' : 'p-2.5 rounded-lg border border-[#E1E8E3] bg-[#F7F9F7]/60'}`}>
        {value ? (
          <img src={value} alt={label || 'Uploaded preview'} className={previewClassName} />
        ) : (
          <div className={`${previewClassName} flex items-center justify-center text-[#8C9B91]`}>
            <ImagePlus className="w-4 h-4" />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={pct !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#14532D] bg-white text-[#14532D] text-xs font-medium hover:bg-[#F0FDF4] cursor-pointer disabled:opacity-60"
          >
            {value ? <RefreshCw className="w-3 h-3" /> : <UploadCloud className="w-3 h-3" />}
            {pct !== null ? `Uploading ${pct}%` : value ? 'Replace' : placeholder}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E1E8E3] bg-white text-xs text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Remove
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {pct !== null && (
        <div className="h-1.5 w-full rounded-full bg-[#EFF3F0] overflow-hidden">
          <div
            className="h-full bg-[#14532D] transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
      {error && (
        <p className="text-[11px] text-red-700 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
