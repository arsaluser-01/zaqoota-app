import { Clock3, Utensils } from 'lucide-react';
import { useMenuCopy } from '../lib/menuCopy';
import type { MenuItem } from '../types/menu';

export function DishQuickFacts({ item }: { item: MenuItem }) {
  const tr = useMenuCopy();
  const minutes = item.preparation_time_minutes;
  const portion = item.portion_size?.trim();
  const hasPrep = typeof minutes === 'number' && Number.isFinite(minutes) && minutes > 0;
  if (!portion && !hasPrep) return null;
  return <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-medium text-[#4C5A50] dark:text-[#CAD6CA]">
    {portion && <span className="inline-flex min-w-0 items-center gap-1">
      <Utensils aria-hidden="true" className="size-3.5 shrink-0" />
      <bdi className="[overflow-wrap:anywhere]">{portion}</bdi>
    </span>}
    {hasPrep && <span className="inline-flex items-center gap-1">
      <Clock3 aria-hidden="true" className="size-3.5 shrink-0" />
      <span>{tr('About {minutes} min prep', { minutes })}</span>
    </span>}
  </div>;
}
