import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  registerWithEmail,
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase.ts';
import { useStore } from '../context/StoreContext.tsx';

export const AuthModal: React.FC = () => {
  const { authModalOpen, authModalMode, closeAuthModal, lang, notify } = useStore();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(authModalMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    setMode(authModalMode);
    setError('');
    setInfo('');
  }, [authModalMode, authModalOpen]);

  if (!authModalOpen) return null;

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
      closeAuthModal();
      notify(lang === 'bn' ? 'সফলভাবে সাইন ইন হয়েছে' : 'Signed in with Google.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        closeAuthModal();
        notify(lang === 'bn' ? 'স্বাগতম!' : 'Welcome back.');
      } else if (mode === 'register') {
        await registerWithEmail(email, password);
        closeAuthModal();
        notify(lang === 'bn' ? 'অ্যাকাউন্ট তৈরি হয়েছে' : 'Account created.');
      } else {
        await resetPasswordByEmail(email);
        setInfo('Password reset link sent to your email.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white w-full max-w-md rounded-xl border border-[#E1E8E3] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EFF3F0] flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#16211A]">
            {mode === 'login'
              ? lang === 'bn'
                ? 'সাইন ইন'
                : 'Sign In'
              : mode === 'register'
                ? lang === 'bn'
                  ? 'নতুন অ্যাকাউন্ট'
                  : 'Create Account'
                : lang === 'bn'
                  ? 'পাসওয়ার্ড রিসেট'
                  : 'Reset Password'}
          </h2>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-lg text-[#526157] hover:bg-[#EFF3F0] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogle()}
            className="w-full h-11 rounded-lg border border-[#E1E8E3] bg-white hover:bg-[#F7F9F7] text-sm font-medium text-[#16211A] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <span className="w-5 h-5 rounded-full bg-[#14532D] text-white text-xs font-bold flex items-center justify-center">
              G
            </span>
            <span>{lang === 'bn' ? 'Google দিয়ে এগিয়ে যান' : 'Continue with Google'}</span>
          </button>

          <div className="flex items-center gap-3 text-xs text-[#526157]">
            <div className="h-px flex-1 bg-[#E1E8E3]" />
            <span>{lang === 'bn' ? 'অথবা ইমেইল' : 'or with email'}</span>
            <div className="h-px flex-1 bg-[#E1E8E3]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#526157] mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-3.5 rounded-lg border border-[#E1E8E3] text-sm focus:outline-none focus:border-[#14532D]"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-medium text-[#526157] mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3.5 rounded-lg border border-[#E1E8E3] text-sm focus:outline-none focus:border-[#14532D]"
                />
              </div>
            )}

            {error && <p className="text-xs text-red-700 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
            {info && <p className="text-xs text-[#14532D] bg-[#F0FDF4] px-3 py-2 rounded-lg">{info}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-[#526157] pt-1">
            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="hover:text-[#14532D] cursor-pointer"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="text-[#14532D] font-medium hover:underline cursor-pointer"
                >
                  Create account
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-[#14532D] font-medium hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
