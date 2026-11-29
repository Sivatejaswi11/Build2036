import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { X, Lock, Mail, User } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import {
  syncBusinessWorkspaceToFirestore,
  syncOwnerProfileToFirestore,
} from '../lib/firestoreSync.ts';
import { api, setAuthToken } from '../lib/api.ts';
import { AuthUser, BusinessRecord, SupportedLanguage } from '../types/aabe.ts';

interface AuthModalProps {
  isOpen: boolean;
  language: SupportedLanguage;
  onClose: () => void;
  onAuthenticated: (user: AuthUser, businesses: BusinessRecord[]) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, language, onClose, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const formatAuthError = (err: unknown, fallback: string): string => {
    const code = (err as { code?: string } | null)?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Google Sign-In window was closed before completing. Please try again.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Your browser blocked the sign-in popup. Please allow popups for this site or sign in with email.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'This domain is not authorized for Google Sign-In yet. You can sign in with email and password below.';
    }
    return err instanceof Error ? err.message : fallback;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await api.register({ name, email, password, preferredLanguage: language });
        setAuthToken(res.token);
        onAuthenticated(res.user, []);
      } else {
        const res = await api.login({ email, password });
        setAuthToken(res.token);
        onAuthenticated(res.user, res.businesses);
      }
    } catch (err: unknown) {
      setError(formatAuthError(err, 'Authentication failed. Please check your details.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      setAuthToken(idToken);
      const synced = await api.syncFirebaseUser();
      try {
        await syncOwnerProfileToFirestore(cred.user, language);
        for (const biz of synced.businesses) {
          await syncBusinessWorkspaceToFirestore(cred.user, biz);
        }
      } catch {
        // Non-blocking: PostgreSQL auth & workspace remain active even if Firestore sync is offline
      }
      onAuthenticated(synced.user, synced.businesses);
    } catch (err: unknown) {
      setError(formatAuthError(err, 'Google Sign-In could not complete.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-md bg-[#FAF8F3] border border-[#D4CEC1] rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-semibold text-[#123524]">
            {mode === 'login' ? 'Sign in to AABE 2036' : 'Create your owner account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in modal"
            className="p-2 text-[#526058] hover:text-[#18221D] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#526058] mb-5">
          Your business records remain private, isolated to your owner account, and saved in your workspace.
        </p>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full py-2.5 px-4 mb-4 bg-white border border-[#D4CEC1] rounded-lg text-sm font-medium text-[#18221D] hover:bg-[#F3EFE6] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          Continue with Google
        </button>

        <div className="relative flex py-2 items-center mb-4">
          <div className="flex-grow border-t border-[#E5E0D5]" />
          <span className="flex-shrink mx-3 text-xs text-[#526058]">or with email</span>
          <div className="flex-grow border-t border-[#E5E0D5]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#18221D] mb-1">Your Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#526058] absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Lakshmi Narayana"
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm focus:outline-none focus:border-[#123524]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#18221D] mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#526058] absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yourbusiness.in"
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm focus:outline-none focus:border-[#123524]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18221D] mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#526058] absolute left-3 top-3" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters with letters & numbers"
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm focus:outline-none focus:border-[#123524]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-[#123524] text-[#FAF8F3] text-sm font-semibold rounded-lg hover:bg-[#1A4731] transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-[#526058]">
          {mode === 'login' ? "New to AABE 2036? " : "Already have an account? "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
            className="font-semibold text-[#123524] hover:underline cursor-pointer"
          >
            {mode === 'login' ? 'Create an account' : 'Sign in instead'}
          </button>
        </p>
      </div>
    </div>
  );
};
