import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Utensils, Lock, Mail, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';

interface OwnerSignupProps {
  onSuccess: () => void;
  onNavigateLogin: () => void;
  onNavigateHome: () => void;
}

export const OwnerSignup: React.FC<OwnerSignupProps> = ({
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

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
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
        password: password.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/owner`,
        },
      });

      if (error) {
        setErrorMsg(error.message || 'Failed to create account.');
      } else if (data.user) {
        // Check if email confirmation is required by Supabase project
        // When email confirmation is required, session is null or identities may be unconfirmed
        if (!data.session) {
          setEmailConfirmationRequired(true);
        } else {
          // Automatic login session established
          onSuccess();
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred during signup.');
    } finally {
      setLoading(false);
    }
  };

  // If email confirmation was requested by Supabase Auth
  if (emailConfirmationRequired) {
    return (
      <div className="min-h-screen bg-[#F6F7F5] flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-[#FFFFFF] py-8 px-6 shadow-xs border border-[#E3E6E3] rounded-3xl sm:px-10 text-center space-y-4">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <h1 className="text-2xl font-extrabold text-[#1C2526] font-heading tracking-tight">
              Check your inbox
            </h1>

            <p className="text-xs text-[#6B7678] leading-relaxed max-w-sm mx-auto">
              We sent an account confirmation email to <strong className="text-[#1C2526]">{email}</strong>. Please tap the verification link inside to activate your restaurant owner account.
            </p>

            <div className="pt-4 border-t border-[#E3E6E3] flex flex-col gap-2">
              <button
                onClick={onNavigateLogin}
                className="w-full min-h-[44px] bg-[#1C2526] hover:bg-[#1C2526]/90 text-[#FFFFFF] font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>Go to Sign In</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={onNavigateHome}
                className="text-xs font-semibold text-[#6B7678] hover:text-[#1C2526] py-2 cursor-pointer"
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
    <div className="min-h-screen bg-[#F6F7F5] flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#C8372D] text-[#FFFFFF] shadow-[0_4px_14px_rgba(200,55,45,0.3)] mb-4">
            <Utensils className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1C2526] font-heading tracking-tight">
            Create Owner Account
          </h1>
          <p className="mt-1 text-sm text-[#6B7678]">
            Sign up to manage your restaurant&apos;s 3D & WebAR menu
          </p>
        </div>

        <div className="mt-8 bg-[#FFFFFF] py-8 px-6 shadow-xs border border-[#E3E6E3] rounded-3xl sm:px-10">
          <form className="space-y-4" onSubmit={handleSignup}>
            {errorMsg && (
              <div className="bg-[#C8372D]/10 border border-[#C8372D]/30 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-[#C8372D]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="signup-email"
                className="block text-xs font-semibold text-[#1C2526] mb-1"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#6B7678]">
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
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E3E6E3] bg-[#F6F7F5] text-sm text-[#1C2526] placeholder-[#6B7678] focus:outline-none focus:border-[#1C2526]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-xs font-semibold text-[#1C2526] mb-1"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#6B7678]">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="signup-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E3E6E3] bg-[#F6F7F5] text-sm text-[#1C2526] placeholder-[#6B7678] focus:outline-none focus:border-[#1C2526]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-confirm-password"
                className="block text-xs font-semibold text-[#1C2526] mb-1"
              >
                Confirm Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#6B7678]">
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
                    <span>Create Account</span>
                    <ArrowRight className="w-4 h-4 text-[#C8372D]" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Sign In Link */}
          <div className="mt-6 pt-4 border-t border-[#E3E6E3] text-center space-y-3">
            <p className="text-xs text-[#6B7678]">
              Already have an owner account?{' '}
              <button
                onClick={onNavigateLogin}
                className="font-bold text-[#1C2526] hover:text-[#C8372D] hover:underline cursor-pointer"
              >
                Sign in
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
    </div>
  );
};
