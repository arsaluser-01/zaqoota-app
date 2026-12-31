import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { X, Mail, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEmail?: string;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  isOpen,
  onClose,
  initialEmail = '',
}) => {
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEmail(initialEmail);
      setSuccess(false);
      setErrorMsg(null);
    }
  }, [isOpen, initialEmail]);

  if (!isOpen) return null;

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    if (!supabase) {
      setErrorMsg('Supabase is not configured.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const redirectUrl = `${window.location.origin}/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectUrl,
      });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setSuccess(true);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to send reset link.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#131714]/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
      <div className="animate-scale-up bg-[#FFFFFF] dark:bg-[#1A201B] text-[#1C2520] dark:text-[#F5F2EB] w-full max-w-md rounded-3xl border border-[#E6E2D8] dark:border-[#2F3B32] shadow-xl overflow-hidden p-6 transition-colors">
        <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D8] dark:border-[#2F3B32]">
          <h2 className="text-base font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
            Reset Password
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#636D64] hover:bg-[#F3EFEA] dark:text-[#9BA69C] dark:hover:bg-[#242D26] cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {success ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              Check your inbox
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] leading-relaxed max-w-xs mx-auto">
              We sent a password reset link to <strong className="text-[#1C2520] dark:text-[#F5F2EB]">{email}</strong>. Follow the link in the email to set a new password.
            </p>
            <button
              onClick={onClose}
              className="mt-4 min-h-[44px] px-6 bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] text-[#FAF8F5] dark:text-[#131714] text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-xs"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="py-4 space-y-4">
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] leading-relaxed">
              Enter the email address associated with your restaurant owner account. We will send you a secure link to reset your password.
            </p>

            {errorMsg && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="reset-email"
                className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1"
              >
                Account Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#636D64] dark:text-[#9BA69C]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="reset-email"
                  type="email"
                  required
                  placeholder="owner@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FAF8F5] dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus:outline-none focus:border-[#C5A059]"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#636D64] hover:bg-[#F3EFEA] dark:text-[#9BA69C] dark:hover:bg-[#242D26] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] px-5 bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] text-[#FAF8F5] dark:text-[#131714] text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 shadow-xs"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Send Reset Link</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
