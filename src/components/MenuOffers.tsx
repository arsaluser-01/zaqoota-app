import { formatPrice } from '../lib/currency';
import { bundleCartItem, toMinor, type OfferSnapshot } from '../lib/offers';
import { getPosterUrl } from '../lib/supabase';
import type { MenuItem, OfferPresentation } from '../types/menu';
import { MenuQuantityControls } from './MenuQuantityControls';
import { BadgePercent, Gift, Sparkles, Tag } from 'lucide-react';

export function DisplayOfferPrice({ price, offer }: { price: number; offer?: OfferPresentation }) {
  return <>
    {offer && <del aria-label={'Original ' + formatPrice(offer.original)} className="mr-1 font-normal opacity-75">{formatPrice(offer.original)}</del>}
    <span>{formatPrice(price)}</span>
  </>;
}

export function OfferBadge({ title }: { title?: string }) {
  return title ? <span className="inline-flex max-w-full items-center gap-1.5 break-words rounded-full border border-[#C5A059]/45 bg-[#C5A059]/15 px-2.5 py-1 text-xs font-extrabold text-[#5A4318] dark:text-[#F3D48B]"><Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{title}</span> : null;
}

export function BundleContents({ contents }: { contents: NonNullable<OfferPresentation['contents']> }) {
  return <ul className="space-y-1 text-sm">
    {contents.map((part, index) => <li className="break-words" key={index}>{part.quantity} × {part.name}</li>)}
  </ul>;
}

export function MenuOffers({ snapshot, dishes, quantities, onAdd, onUpdate }: {
  snapshot: OfferSnapshot | null; dishes: MenuItem[]; quantities: Record<string, number>;
  onAdd: (item: MenuItem) => void; onUpdate: (id: string | number, quantity: number) => void;
}) {
  const discounts = dishes.filter(item => item.offer);
  const bundles = snapshot?.bundles ?? [];
  if (!discounts.length && !bundles.length) return null;
  return <section aria-labelledby="menu-offers" className="space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#9E7B35] dark:text-[#C5A059]"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" />Made for a better meal</p><h2 id="menu-offers" className="font-heading text-xl font-extrabold">Offers and deals</h2></div>
      <span className="rounded-full border border-[#C5A059]/35 bg-[#C5A059]/10 px-3 py-1 text-xs font-semibold">{discounts.length + bundles.length} available</span>
    </header>
    <div className="grid gap-3 sm:grid-cols-2">
      {discounts.map(item => (
        <article key={item.id} className="relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-[#C5A059]/55 bg-gradient-to-br from-[#FFF9E8] via-white to-[#EEF3E9] p-4 shadow-sm dark:from-[#29271E] dark:via-[#1A201B] dark:to-[#20291F]">
          <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C5A059]/20 text-[#7A5B22] dark:text-[#F3D48B]"><BadgePercent className="h-5 w-5" aria-hidden="true" /></span><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-widest text-[#636D64] dark:text-[#9BA69C]">Dish deal</p><OfferBadge title={item.offer?.title} /></div></div><MenuQuantityControls item={item} quantity={quantities[String(item.id)] ?? 0} onAdd={onAdd} onUpdate={onUpdate} /></div>
          <div className="min-w-0"><h3 className="break-words font-heading text-lg font-extrabold">{item.name}</h3><p className="mt-1 text-sm font-semibold text-[#283618] dark:text-[#F5F2EB]"><DisplayOfferPrice price={item.price} offer={item.offer} /></p></div>
        </article>
      ))}
      {bundles.map(bundle => {
        const item = bundleCartItem(bundle);
        const image = getPosterUrl(bundle.poster_path);
        return <article key={item.id} className="min-w-0 space-y-2 rounded-2xl border border-[#C5A059]/45 p-3">
          <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C5A059]/20 text-[#7A5B22] dark:text-[#F3D48B]"><Gift className="h-5 w-5" aria-hidden="true" /></span><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-widest text-[#636D64] dark:text-[#9BA69C]">Meal bundle</p><OfferBadge title={bundle.badge ?? `Save ${formatPrice((toMinor(bundle.separate) - toMinor(bundle.price)) / 100)}`} /></div></div><MenuQuantityControls item={item} quantity={quantities[String(item.id)] ?? 0} onAdd={onAdd} onUpdate={onUpdate} /></div>
          <div className="flex items-center gap-3">
            {image && <img src={image} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0"><h3 className="break-words font-heading text-lg font-extrabold">{item.name}</h3><p className="text-xs text-[#636D64] dark:text-[#9BA69C]">A ready-to-order combination</p></div>
          </div>
          <div className="rounded-xl bg-black/[.035] p-3 dark:bg-white/[.04]"><BundleContents contents={bundle.contents} /></div>
          <div className="flex flex-wrap items-end justify-between gap-2 border-t border-[#C5A059]/25 pt-2"><p className="text-sm font-semibold"><DisplayOfferPrice price={item.price} offer={item.offer} /></p><p className="flex items-center gap-1 text-sm font-extrabold text-[#6D511B] dark:text-[#F3D48B]"><Sparkles className="h-4 w-4" aria-hidden="true" />Save {formatPrice((toMinor(bundle.separate) - toMinor(bundle.price)) / 100)}</p></div>
        </article>;
      })}
    </div>
  </section>;
}
