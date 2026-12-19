import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updatePassword,
  type Auth,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;

try {
  appInstance = getApps().length ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);
} catch (err) {
  console.warn('Firebase initialization skipped or failed:', err);
}

export const auth = authInstance as Auth;
export const isFirebaseAvailable = Boolean(authInstance);
export const googleAuthProvider = new GoogleAuthProvider();

function requireAuth(): Auth {
  if (!authInstance) {
    throw new Error('Authentication is unavailable on this static deployment.');
  }
  return authInstance;
}

export const signInWithGoogle = () => signInWithPopup(requireAuth(), googleAuthProvider);
export const signInWithEmail = (email: string, pass: string) =>
  signInWithEmailAndPassword(requireAuth(), email, pass);
export const registerWithEmail = (email: string, pass: string) =>
  createUserWithEmailAndPassword(requireAuth(), email, pass);
export const resetPasswordByEmail = (email: string) => sendPasswordResetEmail(requireAuth(), email);
export const updateUserPassword = async (newPass: string) => {
  const current = requireAuth();
  if (!current.currentUser) throw new Error('Please sign in first.');
  await updatePassword(current.currentUser, newPass);
};
export const logOut = async () => {
  if (!authInstance) return;
  await signOut(authInstance);
};

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (authInstance) {
    try {
      await authInstance.authStateReady();
      const user = authInstance.currentUser;
      if (user) {
        const token = await user.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
      }
    } catch {
      // proceed unauthenticated if auth state is unavailable
    }
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
