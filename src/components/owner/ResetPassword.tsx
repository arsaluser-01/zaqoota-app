import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { validateNewPassword } from '../../lib/recovery';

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
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) { setError(updateError.message); return; }
      setPassword('');
      setConfirmation('');
      setSaved(true);
    } catch {
      setError('Unable to update your password. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const invalid = !checking && (callbackError || !hasSession);
  return (
    <main className="min-h-screen bg-[#F6F7F5] flex items-center justify-center p-4">
      <section aria-labelledby="reset-title" className="w-full max-w-md bg-white border border-[#E3E6E3] rounded-3xl p-6 space-y-4">
        <h1 id="reset-title" className="text-2xl font-bold text-[#1C2526]">Set a new password</h1>
        {checking ? <p role="status">Checking your reset link…</p> : saved ? (
          <>
            <p role="status">Your password has been updated.</p>
            {error && <p role="alert">{error}</p>}
            <button type="button" disabled={busy} onClick={finish} className="min-h-[48px] px-5 rounded-xl bg-[#1C2526] text-white disabled:opacity-50">
              {busy ? 'Signing out…' : signOutFailed ? 'Retry sign out' : 'Return to login'}
            </button>
          </>
        ) : invalid ? (
          <>
            <p role="alert">{callbackError || 'This reset link is missing or has expired. Request a new link from the login screen.'}</p>
            <button type="button" onClick={onFinish} className="min-h-[48px] px-5 rounded-xl bg-[#1C2526] text-white">Return to login</button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <p>Choose a password with at least 8 characters.</p>
            {error && <p role="alert" className="text-[#C8372D]">{error}</p>}
            <label className="block" htmlFor="new-password">New password</label>
            <input id="new-password" type="password" autoComplete="new-password" required minLength={8} disabled={busy} value={password} onChange={e => setPassword(e.target.value)} className="w-full min-h-[48px] px-3 border rounded-xl" />
            <label className="block" htmlFor="confirm-password">Confirm new password</label>
            <input id="confirm-password" type="password" autoComplete="new-password" required disabled={busy} value={confirmation} onChange={e => setConfirmation(e.target.value)} className="w-full min-h-[48px] px-3 border rounded-xl" />
            <button type="submit" disabled={busy} className="w-full min-h-[48px] rounded-xl bg-[#C8372D] text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save new password'}</button>
          </form>
        )}
      </section>
    </main>
  );
}
