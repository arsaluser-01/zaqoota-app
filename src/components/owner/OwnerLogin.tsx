import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Utensils, Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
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
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#131714] text-[#1C2520] dark:text-[#F5F2EB] flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8 transition-colors relative">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#283618] text-[#FAF8F5] border border-[#C5A059]/40 shadow-xs mb-4">
            <Utensils className="w-7 h-7 text-[#C5A059]" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading tracking-tight">
            {staff ? 'Restaurant Staff' : 'Restaurant Owner Portal'}
          </h1>
          <p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">
            {staff ? 'Sign in to view table service requests' : 'Sign in to manage dishes, pricing, and availability'}
          </p>
        </div>

        <div className="mt-8 bg-[#FFFFFF] dark:bg-[#1A201B] py-8 px-6 shadow-xs border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl sm:px-10 transition-colors">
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
                className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#636D64] dark:text-[#9BA69C]">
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
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FAF8F5] dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus:outline-none focus:border-[#C5A059]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="owner-password"
                  className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-[11px] font-semibold text-[#9E7B35] dark:text-[#C5A059] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#636D64] dark:text-[#9BA69C]">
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
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FAF8F5] dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus:outline-none focus:border-[#C5A059]"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] active:scale-[0.99] text-[#FAF8F5] dark:text-[#131714] font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 shadow-xs"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{staff ? 'Sign In to Table Service' : 'Sign In to Dashboard'}</span>
                    <ArrowRight className="w-4 h-4 text-[#C5A059] dark:text-[#131714]" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Sign Up Link */}
          <div className="mt-6 pt-4 border-t border-[#E6E2D8] dark:border-[#2F3B32] text-center space-y-3">
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">
              {staff ? 'New to Zaqoota?' : 'New restaurant owner?'}{' '}
              <button
                onClick={onNavigateSignup}
                className="font-bold text-[#283618] dark:text-[#C5A059] hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </p>

            <div>
              {!staff && <a href="/staff" className="mr-4 text-xs font-semibold underline">Staff sign in</a>}
              <button
                onClick={onNavigateHome}
                className="text-xs font-semibold text-[#636D64] dark:text-[#9BA69C] hover:text-[#1C2520] dark:hover:text-[#F5F2EB] cursor-pointer"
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
