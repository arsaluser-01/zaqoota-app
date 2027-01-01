import type { ReactNode } from 'react';

export type MenuSectionLayout = 'list' | 'grid';

export function MenuCategorySection({ id, categoryId, title, count, layout, children }: {
  id: string; categoryId?: string | number; title: ReactNode; count: number; layout: MenuSectionLayout; children: ReactNode;
}) {
  return <section id={id} data-menu-category-section={categoryId} aria-labelledby={id + '-heading'} className="fl-menu-category pt-2 md:pt-0">
    <div className="mb-3 flex items-center gap-2">
      <h2 id={id + '-heading'} className="fl-section-heading font-heading text-lg font-bold capitalize tracking-tight text-ink dark:text-cream">{title}</h2>
      <span className="rounded-full border border-paper-border bg-paper-subtle px-2 py-0.5 text-xs font-semibold text-ink-muted dark:border-night-border dark:bg-night-subtle dark:text-cream-muted">{count}</span>
    </div>
    <div className={layout === 'list' ? 'fl-menu-list-grid stagger grid grid-cols-1 gap-3 md:grid-cols-2 lg:gap-4'
      : 'fl-menu-card-grid stagger grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:gap-5 xl:grid-cols-4'}>
      {children}
    </div>
  </section>;
}
