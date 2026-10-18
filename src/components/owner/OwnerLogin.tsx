import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Utensils, Lock, Mail, ArrowRight, AlertCircle, KeyRound } from 'lucide-react';
import { ForgotPasswordModal } from './ForgotPasswordModal';

interface OwnerLoginProps {
  onSuccess: () => void;
  onNavigateSignup: () => void;
  onNavigateHome: () => void;
}

export const OwnerLogin: React.FC<OwnerLoginProps> = ({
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
    <div className="min-h-screen bg-[#F6F7F5] flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#C8372D] text-[#FFFFFF] shadow-[0_4px_14px_rgba(200,55,45,0.3)] mb-4">
            <Utensils className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1C2526] font-heading tracking-tight">
            Restaurant Owner Portal
          </h1>
          <p className="mt-1 text-sm text-[#6B7678]">
            Sign in to manage dishes, pricing, and availability
          </p>
        </div>

        <div className="mt-8 bg-[#FFFFFF] py-8 px-6 shadow-xs border border-[#E3E6E3] rounded-3xl sm:px-10">
          <form className="space-y-4" onSubmit={handleLogin}>
            {errorMsg && (
              <div className="bg-[#C8372D]/10 border border-[#C8372D]/30 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-[#C8372D]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="owner-email"
                className="block text-xs font-semibold text-[#1C2526] mb-1"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#6B7678]">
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
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E3E6E3] bg-[#F6F7F5] text-sm text-[#1C2526] placeholder-[#6B7678] focus:outline-none focus:border-[#1C2526]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="owner-password"
                  className="block text-xs font-semibold text-[#1C2526]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-[11px] font-semibold text-[#C8372D] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#6B7678]">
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
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E3E6E3] bg-[#F6F7F5] text-sm text-[#1C2526] placeholder-[#6B7678] focus:outline-none focus:border-[#1C2526]"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] bg-[#1C2526] hover:bg-[#1C2526]/90 active:scale-[0.99] text-[#FFFFFF] font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-[#FFFFFF] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Sign In to Dashboard</span>
                    <ArrowRight className="w-4 h-4 text-[#C8372D]" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Sign Up Link */}
          <div className="mt-6 pt-4 border-t border-[#E3E6E3] text-center space-y-3">
            <p className="text-xs text-[#6B7678]">
              New restaurant owner?{' '}
              <button
                onClick={onNavigateSignup}
                className="font-bold text-[#1C2526] hover:text-[#C8372D] hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </p>

            <div>
              <button
                onClick={onNavigateHome}
                className="text-xs font-semibold text-[#6B7678] hover:text-[#1C2526] cursor-pointer"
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
