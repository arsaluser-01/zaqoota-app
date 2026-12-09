import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  findLoyaltyRestaurant, isLoyaltyCredential, loyaltyButton, loyaltyField, loyaltyPanel, operate, toMinorUnits,
  type Operation,
} from '../lib/loyalty';

import LoyaltyQrScanner from './LoyaltyQrScanner';

const failure = {
  disabled: 'Loyalty is disabled for this restaurant.',
  invalid_code: 'This code is expired, already used, or invalid for this restaurant.',
  invalid_purchase: 'Confirm a unique receipt reference and a purchase amount that meets the minimum.',
  insufficient: 'This card has too few stamps for this reward.',
  visit_award_required: 'Open the paid table visit in Orders to award this stamp.',
  duplicate_purchase: 'A stamp was already issued for this receipt. Ask the customer to present a fresh code before another transaction.',
};

export function LoyaltyOperator({ restaurant, currency, onConfirmed }: { restaurant: string; currency?: string; onConfirmed?: () => void }) {
  const [code, setCode] = useState('');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [checked, setChecked] = useState<Operation>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [scanning, setScanning] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);

  const replaceCode = useCallback((value: string) => {
    setCode(value);
    setChecked(undefined);
    setMessage('');
    setReference('');
    setAmount('');
  }, []);
  const acceptScannedCode = useCallback((value: string) => {
    replaceCode(value);
    setScanning(false);
    setMessage('Code scanned. Check the code to continue.');
    codeInput.current?.focus();
  }, [replaceCode]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || scanning || !isLoyaltyCredential(code.trim())) return;
    const action = checked?.action ?? 'check';
    const minor = amount.trim() ? toMinorUnits(amount) : null;
    if (action === 'award' && amount.trim() && minor === null) {
      setMessage('Enter a valid purchase amount with up to two decimal places.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const result = await operate(restaurant, code.trim(), action, reference, minor);
      if (result.status === 'valid') setChecked(result);
      else if (result.status === 'confirmed') {
        setMessage((action === 'redeem' ? 'Reward redeemed. Fulfill: ' + result.reward + '. ' : 'Stamp awarded. ') +
          'Balance: ' + result.balance + '. Transaction: ' + result.transaction_id);
        setChecked(undefined);
        setCode('');
        setReference('');
        setAmount('');
        onConfirmed?.();
      } else {
        if (result.status === 'disabled' || result.status === 'invalid_code' || result.status === 'insufficient' || result.status === 'duplicate_purchase' || result.status === 'visit_award_required') setChecked(undefined);
        if (result.status === 'duplicate_purchase') {
          setCode('');
          setReference('');
          setAmount('');
        }
        setMessage(failure[result.status]);
      }
    } catch {
      setMessage('Could not verify the operation. If you already confirmed it, check transaction history before trying again.');
    } finally {
      setBusy(false);
    }
  }

  return <section className={loyaltyPanel}>
    <h3 className="font-bold">Award stamps or fulfill rewards</h3>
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
        {checked && <p className="text-sm">Card balance: {checked.balance} stamps.</p>}
        {checked?.action === 'award' && <>
          <label className="block text-sm">Unique receipt or order reference
            <input className={loyaltyField} value={reference} onChange={event => setReference(event.target.value)} required maxLength={80} />
          </label>
          <label className="block text-sm">Confirmed purchase total {currency ? '(' + currency + ')' : ''}
            <input className={loyaltyField} inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)}
              required={Boolean(checked.minimum_minor)} maxLength={10} />
          </label>
          {Boolean(checked.minimum_minor) && <p className="text-sm">Minimum: {currency} {((checked.minimum_minor ?? 0) / 100).toFixed(2)}</p>}
          <p className="text-sm">Confirm the receipt and eligible purchase before awarding the stamp.</p>
        </>}
        {checked?.action === 'redeem' && <p className="text-sm">Confirm to deduct {checked.target} stamps and fulfill {checked.reward}.</p>}
        <button className={loyaltyButton} disabled={!isLoyaltyCredential(code.trim()) || busy || scanning} type="submit">
          {busy ? 'Checking…' : checked?.action === 'award' ? 'Confirm stamp' : checked?.action === 'redeem' ? 'Confirm redemption' : 'Check code'}
        </button>
      </fieldset>
    </form>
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
