import { Check } from 'lucide-react';
import { useMenuCopy } from '../../lib/menuCopy';

const steps = [['submitted', 'Sent'], ['confirmed', 'Confirmed'], ['served', 'Served']] as const;

/** A picture of the status that is already written beside it, so screen readers skip it. */
export function OrderProgress({ status }: { status: string }) {
  const tr = useMenuCopy();
  const current = steps.findIndex(([key]) => key === status);
  if (current < 0) return null;
  return <div aria-hidden="true" data-order-progress={status} className="isolate my-2 flex">
    {steps.map(([key, label], index) => <span key={key} className="relative flex flex-1 flex-col items-center gap-1 text-xs font-semibold">
      {index > 0 && <span className={`absolute end-1/2 top-3 h-0.5 w-full ${index <= current ? 'bg-[#C5A059]' : 'bg-current/15'}`} />}
      {/* A new key replays the movement when the restaurant moves the order on. */}
      <span key={String(index <= current)} className={`relative z-10 grid size-6 place-items-center rounded-full ${index <= current
        ? 'animate-pop bg-[#C5A059] text-[#131714]' : 'border border-[#C5A059]/60 bg-[#FAF8F5] dark:bg-[#1A201B]'}`}>
        {index <= current && <Check className="size-3.5" strokeWidth={3} />}
        {index === current && status !== 'served' && <span className="halo absolute inset-0 rounded-full" />}
      </span>
      {tr(label)}
    </span>)}
  </div>;
}
