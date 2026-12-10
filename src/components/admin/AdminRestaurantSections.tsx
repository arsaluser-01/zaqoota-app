import React, { useId, useRef, type ReactNode } from 'react';

const labels = {
  catalog: 'Catalog',
  orders: 'Order value',
  reports: 'Listing reports',
  guest: 'Rewards & feedback',
  support: 'Support checks',
  billing: 'Billing',
} as const;
type SectionKey = keyof typeof labels;
export function AdminRestaurantSections({ sections }: { sections: Record<SectionKey, ReactNode> }) {
  const id = useId();
  const regions = useRef<Partial<Record<SectionKey, HTMLElement>>>({});
  const keys = Object.keys(labels) as SectionKey[];
  return <div className="min-w-0 space-y-4">
    <nav aria-label="Restaurant tools" className="flex flex-wrap gap-2 rounded-2xl border border-[#D7DCCF] bg-white p-2 dark:border-[#44564A] dark:bg-[#1A201B]">
      {keys.map(key => <button key={key} type="button" aria-controls={id + '-' + key}
        className="min-h-11 rounded-xl border border-[#D7DCCF] px-3 py-2 text-sm font-semibold hover:bg-[#EEF1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A6B36] dark:border-[#44564A] dark:hover:bg-[#2C3E33] dark:focus-visible:outline-[#E8C079]"
        onClick={() => {
          const region = regions.current[key];
          region?.focus({ preventScroll: true });
          region?.scrollIntoView({ block: 'start' });
        }}>{labels[key]}</button>)}
    </nav>
    {keys.map(key => <section key={key} id={id + '-' + key} ref={node => {
      if (node) regions.current[key] = node;
      else delete regions.current[key];
    }} aria-label={labels[key]} tabIndex={-1} className="min-w-0 scroll-mt-24 rounded-xl">
      {sections[key]}
    </section>)}
  </div>;
}
