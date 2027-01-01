import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { minimumPasswordLength, validateNewPassword } from '../../lib/recovery';
import { Lock, Mail, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { DaavaroLogo } from '../DaavaroLogo';
import { ThemeToggle } from '../ThemeToggle';

interface OwnerSignupProps {
  staff?: boolean;
  onSuccess: () => void;
  onNavigateLogin: () => void;
  onNavigateHome: () => void;
}

export const OwnerSignup: React.FC<OwnerSignupProps> = ({
  staff = false,
  onSuccess,
  onNavigateLogin,
  onNavigateHome,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailConfirmationRequired, setEmailConfirmationRequired] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password.trim() || !confirmPassword.trim()) {
      setErrorMsg('Please fill in all fields.');
      return;
    }

    const passwordProblem = validateNewPassword(password, confirmPassword);
    if (passwordProblem) {
      setErrorMsg(passwordProblem);
      return;
    }

    if (!supabase) {
      setErrorMsg('Supabase credentials are not configured.');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/owner`,
        },
      });

      if (error) {
        setErrorMsg(error.message || 'Failed to create account.');
      } else if (data.user) {
        if (!data.session) {
          setEmailConfirmationRequired(true);
        } else {
          onSuccess();
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred during signup.');
    } finally {
      setLoading(false);
    }
  };

  if (emailConfirmationRequired) {
    return (
      <div className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8 transition-colors relative">
        <div className="absolute top-4 right-4 z-10">
          <ThemeToggle />
        </div>
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-paper-card dark:bg-night-panel py-8 px-6 shadow-xs border border-paper-border dark:border-night-border rounded-3xl sm:px-10 text-center space-y-4">
            <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 rounded-2xl flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <h1 className="text-2xl font-extrabold text-ink dark:text-cream font-heading tracking-tight">
              Check your inbox
            </h1>

            <p className="text-xs text-ink-muted dark:text-cream-muted leading-relaxed max-w-sm mx-auto">
              We sent an account confirmation email to <strong className="text-ink dark:text-cream">{email}</strong>.
              {staff ? ' After verifying your email, reopen your staff invitation.' : ' Please tap the verification link inside to activate your restaurant owner account.'}
            </p>

            <div className="pt-4 border-t border-paper-border dark:border-night-border flex flex-col gap-2">
              <button
                type="button"
                onClick={onNavigateLogin}
                className="w-full min-h-[44px] bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                <span>Go to Sign In</span>
                <ArrowRight className="w-3.5 h-3.5 text-brass dark:text-night-base" />
              </button>

              <button
                type="button"
                onClick={onNavigateHome}
                className="text-xs font-semibold text-ink-muted dark:text-cream-muted hover:text-ink dark:hover:text-cream py-2 cursor-pointer"
              >
                ← Back to customer menu
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8 transition-colors relative">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <div className="mb-5 flex justify-center"><DaavaroLogo className="h-11" /></div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-cream font-heading tracking-tight">
            {staff ? 'Create Staff Account' : 'Create Owner Account'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted dark:text-cream-muted">
            {staff ? 'Create an account to accept your restaurant’s staff invitation' : 'Sign up to manage your restaurant’s 3D & WebAR menu'}
          </p>
        </div>

        <div className="mt-8 bg-paper-card dark:bg-night-panel py-8 px-6 shadow-xs border border-paper-border dark:border-night-border rounded-3xl sm:px-10 transition-colors">
          <form className="space-y-4" onSubmit={handleSignup}>
            {errorMsg && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="signup-email"
                className="block text-xs font-semibold text-ink dark:text-cream mb-1"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-ink-muted dark:text-cream-muted">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="signup-email"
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
              <label
                htmlFor="signup-password"
                className="block text-xs font-semibold text-ink dark:text-cream mb-1"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-ink-muted dark:text-cream-muted">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="signup-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder={`At least ${minimumPasswordLength} characters`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle text-sm text-ink dark:text-cream placeholder:text-ink-muted dark:placeholder:text-cream-muted/60 focus:outline-none focus:border-brass"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-confirm-password"
                className="block text-xs font-semibold text-ink dark:text-cream mb-1"
              >
                Confirm Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-ink-muted dark:text-cream-muted">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="signup-confirm-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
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
                    <span>Create Account</span>
                    <ArrowRight className="w-4 h-4 text-brass dark:text-night-base" />
                  </>
                )}
              </button>
            </div>
          </form>

          <p className="mt-4 text-center text-xs text-ink-muted dark:text-cream-muted">
            See how we use your information on our{' '}
            <a href="/privacy" target="_blank" rel="noopener" className="font-semibold underline">privacy page</a>.
          </p>

          {/* Sign In Link */}
          <div className="mt-6 pt-4 border-t border-paper-border dark:border-night-border text-center space-y-3">
            <p className="text-xs text-ink-muted dark:text-cream-muted">
              {staff ? 'Already have an account?' : 'Already have an owner account?'}{' '}
              <button
                type="button"
                onClick={onNavigateLogin}
                className="font-bold text-olive-deep dark:text-brass hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </p>

            <div>
              <button
                type="button"
                onClick={onNavigateHome}
                className="text-xs font-semibold text-ink-muted dark:text-cream-muted hover:text-ink dark:hover:text-cream cursor-pointer"
              >
                ← Back to customer menu
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
