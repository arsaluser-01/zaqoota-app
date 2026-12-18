import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  findLoyaltyRestaurant, isLoyaltyCredential, loyaltyButton, loyaltyField, loyaltyPanel, operate,
  type Operation,
} from '../lib/loyalty';
import LoyaltyQrScanner from './LoyaltyQrScanner';

const failure = {
  disabled: 'Loyalty is disabled for this restaurant.',
  invalid_code: 'This code is expired, already used, or invalid for this restaurant.',
  invalid_purchase: 'Only a verified paid table visit can earn a stamp.',
  insufficient: 'This card has too few stamps for this reward.',
  visit_award_required: 'Only a verified paid table visit can earn a stamp.',
  duplicate_purchase: 'Only one stamp can be awarded per paid visit.',
};

export function LoyaltyOperator({ restaurant, onConfirmed, onOpenOrders }: {
  restaurant: string;
  currency?: string;
  onConfirmed?: () => void;
  onOpenOrders?: () => void;
}) {
  const [code, setCode] = useState('');
  const [checked, setChecked] = useState<Operation>();
  const [stampHandoff, setStampHandoff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [scanning, setScanning] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);

  const replaceCode = useCallback((value: string) => {
    setCode(value);
    setChecked(undefined);
    setStampHandoff(false);
    setMessage('');
  }, []);
  const acceptScannedCode = useCallback((value: string) => {
    replaceCode(value);
    setScanning(false);
    setMessage('Code scanned. Check the code to continue.');
    codeInput.current?.focus();
  }, [replaceCode]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (inFlight.current || scanning || stampHandoff || !isLoyaltyCredential(code.trim())) return;
    const action = checked?.action === 'redeem' ? 'redeem' : 'check';
    inFlight.current = true;
    setBusy(true);
    setMessage('');
    try {
      const result = await operate(restaurant, code.trim(), action);
      // Older server versions can still report a stamp code as valid. Treat it
      // as a handoff, never as an instruction to issue a stamp from this form.
      if (result.status === 'visit_award_required' || (result.status === 'valid' && result.action === 'award')) {
        setChecked(undefined);
        setStampHandoff(true);
      } else if (result.status === 'valid' && result.action === 'redeem') {
        setChecked(result);
      } else if (result.status === 'confirmed' && action === 'redeem') {
        replaceCode('');
        setMessage('Reward redeemed. Fulfill: ' + result.reward + '. Balance: ' + result.balance + '. Transaction: ' + result.transaction_id);
        onConfirmed?.();
      } else {
        setChecked(undefined);
        setMessage(result.status === 'valid' || result.status === 'confirmed' ? 'Could not verify this code.' : failure[result.status]);
      }
    } catch {
      setChecked(undefined);
      setMessage('Could not verify the operation. If you already confirmed it, check transaction history before trying again.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <section className={loyaltyPanel}>
    <h3 className="font-bold">Check reward codes and fulfill rewards</h3>
    <p className="text-sm">Eligible stamps are awarded automatically when staff confirm payment for the visit. Scan a reward QR here only to redeem an earned reward.</p>
    <form className="space-y-3" onSubmit={submit}>
      <fieldset className="space-y-3" disabled={busy}>
        <legend className="sr-only">Loyalty transaction</legend>
        <label className="block text-sm">Customer’s one-time code
          <input ref={codeInput} className={loyaltyField} value={code} maxLength={36} autoComplete="off" spellCheck={false} onChange={event => {
            setScanning(false);
            replaceCode(event.target.value);
          }} />
        </label>
        {scanning ? <LoyaltyQrScanner onCode={acceptScannedCode} onClose={() => { setScanning(false); codeInput.current?.focus(); }} />
          : <button type="button" className={loyaltyButton} disabled={busy}
          onClick={() => { replaceCode(''); setScanning(true); }}>Scan loyalty QR</button>}
        {checked?.action === 'redeem' && <p className="text-sm">Card balance: {checked.balance} stamps. Confirm to deduct {checked.target} stamps and fulfill {checked.reward}.</p>}
        {!stampHandoff && <button className={loyaltyButton} disabled={!isLoyaltyCredential(code.trim()) || busy || scanning} type="submit">
          {busy ? 'Checking…' : checked?.action === 'redeem' ? 'Confirm redemption' : 'Check code'}
        </button>}
      </fieldset>
    </form>
    {stampHandoff && <div className="space-y-2 rounded-xl border border-current/20 p-3 text-sm">
      <p role="status">This is an old stamp code and cannot be redeemed. For eligible visits with a linked loyalty card, confirming payment awards the stamp automatically. Ask the diner for a reward QR if they are claiming a reward.</p>
      {onOpenOrders && <button type="button" className={loyaltyButton} onClick={onOpenOrders}>Open Table-wise visits</button>}
    </div>}
    {message && <p role="status" className="text-sm [overflow-wrap:anywhere]">{message}</p>}
  </section>;
}

type LoyaltyAccess =
  | { status: 'allowed'; restaurant: string }
  | { status: 'denied' | 'error' };

function LoyaltyStaffAccess({ code }: { code: string }) {
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<{ code: string; attempt: number; result: LoyaltyAccess }>();
  const result = snapshot?.code === code && snapshot.attempt === attempt ? snapshot.result : undefined;
  useEffect(() => {
    let current = true;
    const settle = (access: LoyaltyAccess) => { if (current) setSnapshot({ code, attempt, result: access }); };
    findLoyaltyRestaurant(code).then(value => {
      if (typeof value === 'string' && value.trim()) settle({ status: 'allowed', restaurant: value });
      else if (value === null) settle({ status: 'denied' });
      else settle({ status: 'error' });
    }).catch(() => settle({ status: 'error' }));
    return () => { current = false; };
  }, [code, attempt]);

  return <main className="mx-auto max-w-lg space-y-4 p-4 text-[#1C2520] dark:text-[#F5F2EB]">
    <h1 className="text-xl font-bold">Loyalty staff tools</h1>
    {result?.status === 'allowed' ? <LoyaltyOperator key={code} restaurant={result.restaurant} /> :
      result?.status === 'error' ? <>
        <p role="status">Could not check loyalty access. Try again when connected.</p>
        <button type="button" className={loyaltyButton} onClick={() => setAttempt(value => value + 1)}>Retry access check</button>
      </> : <p role="status">
        {result ? 'This account does not have loyalty access for that restaurant.' : 'Checking restaurant access…'}
      </p>}
  </main>;
}

export default function LoyaltyStaffPage({ code }: { code: string }) {
  return <LoyaltyStaffAccess key={code} code={code} />;
}
