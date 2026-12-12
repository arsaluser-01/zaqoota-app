import { useMenuCopy } from '../lib/menuCopy';
import React from 'react';
import { Gift, MessageSquare } from 'lucide-react';

const shortcut = 'inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#D9D6C9] bg-white px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#735524] dark:border-[#465446] dark:bg-[#1B231D] dark:focus-visible:outline-[#F6C66A]';

export function openMenuRewards(event?: React.MouseEvent<HTMLAnchorElement>) {
  const trigger = document.querySelector<HTMLButtonElement>('#restaurant-loyalty > button[aria-haspopup="dialog"]');
  if (trigger) {
    event?.preventDefault();
    trigger.click();
  }
}

export function MenuVisitShortcuts({ rewards, feedback }: { rewards: boolean; feedback: boolean }) {
  const tr = useMenuCopy();
  if (!rewards && !feedback) return null;
  return <div role="group" aria-label={tr("Restaurant rewards and feedback")} className="flex flex-wrap gap-2">
    {rewards && <a className={shortcut} href="#restaurant-loyalty" onClick={openMenuRewards}>
      <Gift aria-hidden="true" className="size-4" /> {tr("Rewards")}
    </a>}
    {feedback && <a className={shortcut} href="#restaurant-feedback" onClick={() => {
      window.dispatchEvent(new Event('foodlantern:open-visit-feedback'));
      document.querySelector<HTMLButtonElement>('#restaurant-feedback button')?.focus({ preventScroll: true });
    }}>
      <MessageSquare aria-hidden="true" className="size-4" /> {tr("Feedback")}
    </a>}
  </div>;
}
