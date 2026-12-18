import React, { useEffect, useState } from 'react';
import { findLoyaltyRestaurant, loyaltyButton, loyaltyPanel } from '../lib/loyalty';

export function LoyaltyOperator({ onOpenOrders }: {
  restaurant: string;
  onConfirmed?: () => void;
  onOpenOrders?: () => void;
}) {
  return <section className={loyaltyPanel} aria-label="Dish rewards">
    <h2 className="text-base font-bold">Dish rewards</h2>
    <p className="text-sm">Diners choose their free dish from their own loyalty card. No redemption QR or payment is required.</p>
    <p className="text-sm">Open Live Tickets to serve complimentary rewards. Confirm the diner is at the table before serving.</p>
    {onOpenOrders && <button type="button" className={loyaltyButton} onClick={onOpenOrders}>Open Live Tickets</button>}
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
