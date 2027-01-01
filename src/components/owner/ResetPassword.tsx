import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { minimumPasswordLength, validateNewPassword } from '../../lib/recovery';
import { ThemeToggle } from '../ThemeToggle';
import { recoveryMfa, updateRecoveredPassword } from '../../lib/recoveryMfa';

interface Props {
  checking: boolean;
  hasSession: boolean;
  callbackError: string | null;
  onFinish: () => void;
}

export function ResetPassword({ checking, hasSession, callbackError, onFinish }: Props) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const [mfa,setMfa]=useState<'checking'|'required'|'ready'|'error'>('checking');
  const [code,setCode]=useState('');
  const [mfaRetry,setMfaRetry]=useState(0);
  useEffect(()=>{
    if(checking||!hasSession||callbackError||!supabase)return;
    let stale=false;setMfa('checking');
    recoveryMfa(supabase.auth).then(result=>{if(!stale)setMfa(result.required?'required':'ready');})
      .catch(e=>{if(!stale){setMfa('error');setError(e.message);}});
    return()=>{stale=true;};
  },[checking,hasSession,callbackError,mfaRetry]);

  const finish = async () => {
    setBusy(true);
    try {
      const result = await supabase?.auth.signOut({ scope: 'local' });
      if (result?.error) throw result.error;
      onFinish();
    } catch {
      setSignOutFailed(true);
      setError('Your password was saved. Please retry signing out before returning to login.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const validation = validateNewPassword(password, confirmation);
    if (validation) { setError(validation); return; }
    if (!supabase || !hasSession || callbackError) { setError('Request a new reset link to continue.'); return; }
    setBusy(true);
    setError(null);
    try {
      await updateRecoveredPassword(supabase.auth,password,code);
      setCode('');
      setPassword('');
      setConfirmation('');
      setSaved(true);
    } catch (e) {
      setCode('');
      setError(e instanceof Error?e.message:'Unable to update your password. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const invalid = !checking && (callbackError || !hasSession);
  return (
    <main className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream flex items-center justify-center p-4 transition-colors relative">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      <section aria-labelledby="reset-title" className="w-full max-w-md bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-3xl p-6 space-y-4 shadow-xs transition-colors">
        <h1 id="reset-title" className="text-2xl font-bold text-ink dark:text-cream font-heading">Set a new password</h1>
        {checking ? (
          <p role="status" className="text-xs text-ink-muted dark:text-cream-muted">Checking your reset link…</p>
        ) : saved ? (
          <>
            <p role="status" className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">Your password has been updated.</p>
            {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
            <button
              type="button"
              disabled={busy}
              onClick={finish}
              className="min-h-[48px] px-5 rounded-xl bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs cursor-pointer disabled:opacity-50 transition-colors"
            >
              {busy ? 'Signing out…' : signOutFailed ? 'Retry sign out' : 'Return to login'}
            </button>
          </>
        ) : invalid ? (
          <>
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{callbackError || 'This reset link is missing or has expired. Request a new link from the login screen.'}</p>
            <button
              type="button"
              onClick={onFinish}
              className="min-h-[48px] px-5 rounded-xl bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs cursor-pointer transition-colors"
            >
              Return to login
            </button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <p className="text-xs text-ink-muted dark:text-cream-muted">Choose a password with at least {minimumPasswordLength} characters.</p>
            {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
            {mfa==='checking'&&<p role="status" className="text-sm">Checking authenticator requirements…</p>}
            {mfa==='error'&&<button type="button" className="min-h-11 underline" onClick={()=>setMfaRetry(x=>x+1)}>Retry authenticator check</button>}
            {mfa==='required'&&<div className="space-y-2 rounded-xl border border-brass/50 p-3">
              <label htmlFor="recovery-authenticator" className="block text-sm font-semibold">Authenticator code</label>
              <p className="text-xs">Use the existing code for this account in your authenticator app. It may still be listed as Zaqoota. Verification is required before changing this account’s password.</p>
              <input id="recovery-authenticator" className="w-full min-h-12 rounded-xl border border-brass/50 bg-transparent px-3" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required disabled={busy}/>
            </div>}
            <div>
              <label className="block text-xs font-semibold text-ink dark:text-cream mb-1" htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={minimumPasswordLength}
                disabled={busy}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full min-h-[48px] px-3.5 border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle text-ink dark:text-cream rounded-xl text-sm focus:outline-none focus:border-brass"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink dark:text-cream mb-1" htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                disabled={busy}
                value={confirmation}
                onChange={e => setConfirmation(e.target.value)}
                className="w-full min-h-[48px] px-3.5 border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle text-ink dark:text-cream rounded-xl text-sm focus:outline-none focus:border-brass"
              />
            </div>
            <button
              type="submit"
              disabled={busy||mfa==='checking'||mfa==='error'}
              className="w-full min-h-[48px] rounded-xl bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs cursor-pointer transition-colors disabled:opacity-50 shadow-xs"
            >
              {busy ? 'Saving…' : 'Save new password'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
