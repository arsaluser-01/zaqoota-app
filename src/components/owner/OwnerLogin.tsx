import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
import { DaavaroLogo } from '../DaavaroLogo';
import { ForgotPasswordModal } from './ForgotPasswordModal';
import { ThemeToggle } from '../ThemeToggle';

interface OwnerLoginProps {
  staff?: boolean;
  onSuccess: () => void;
  onNavigateSignup: () => void;
  onNavigateHome: () => void;
}

export const OwnerLogin: React.FC<OwnerLoginProps> = ({
  staff = false,
  onSuccess,
  onNavigateSignup,
  onNavigateHome,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    if (!supabase) {
      setErrorMsg('Supabase is not configured. Please check your environment variables.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const { error: initialError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      let error = initialError;
      // Older signup versions stripped surrounding spaces before saving passwords.
      // Try the exact password first so newly reset passwords retain every character.
      if (error?.code === 'invalid_credentials' && password !== password.trim() && password.trim()) {
        const legacyAttempt = await supabase.auth.signInWithPassword({ email: email.trim(), password: password.trim() });
        error = legacyAttempt.error;
      }

      if (error) {
        setErrorMsg(error.message || 'Invalid email or password.');
      } else {
        onSuccess();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8 transition-colors relative">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <div className="mb-5 flex justify-center"><DaavaroLogo className="h-11" /></div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-cream font-heading tracking-tight">
            {staff ? 'Restaurant Staff' : 'Restaurant Owner Portal'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted dark:text-cream-muted">
            {staff ? 'Sign in to view table service requests' : 'Sign in to manage dishes, pricing, and availability'}
          </p>
        </div>

        <div className="animate-rise mt-8 bg-paper-card dark:bg-night-panel py-8 px-6 shadow-xs border border-paper-border dark:border-night-border rounded-3xl sm:px-10 transition-colors">
          <form className="space-y-4" onSubmit={handleLogin}>
            {errorMsg && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="owner-email"
                className="block text-xs font-semibold text-ink dark:text-cream mb-1"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-ink-muted dark:text-cream-muted">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="owner-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="owner@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle text-sm text-ink dark:text-cream placeholder:text-ink-muted dark:placeholder:text-cream-muted/60 focus:outline-none focus:border-brass"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="owner-password"
                  className="block text-xs font-semibold text-ink dark:text-cream"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-[11px] font-semibold text-brass-deep dark:text-brass hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-ink-muted dark:text-cream-muted">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="owner-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle text-sm text-ink dark:text-cream placeholder:text-ink-muted dark:placeholder:text-cream-muted/60 focus:outline-none focus:border-brass"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] active:scale-[0.99] text-paper-base dark:text-night-base font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 shadow-xs"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{staff ? 'Sign In to Table Service' : 'Sign In to Dashboard'}</span>
                    <ArrowRight className="w-4 h-4 text-brass dark:text-night-base" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Sign Up Link */}
          <div className="mt-6 pt-4 border-t border-paper-border dark:border-night-border text-center space-y-3">
            <p className="text-xs text-ink-muted dark:text-cream-muted">
              {staff ? 'New to Daavaro?' : 'New restaurant owner?'}{' '}
              <button
                onClick={onNavigateSignup}
                className="font-bold text-olive-deep dark:text-brass hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </p>

            <div>
              {!staff && <a href="/staff" className="mr-4 text-xs font-semibold underline">Staff sign in</a>}
              <button
                onClick={onNavigateHome}
                className="text-xs font-semibold text-ink-muted dark:text-cream-muted hover:text-ink dark:hover:text-cream cursor-pointer"
              >
                ← Back to customer menu
              </button>
            </div>
          </div>
        </div>
      </div>

      <ForgotPasswordModal
        isOpen={showForgotModal}
        onClose={() => setShowForgotModal(false)}
        initialEmail={email}
      />
    </div>
  );
};
