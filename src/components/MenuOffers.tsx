import { formatPrice } from '../lib/currency';
import { bundleCartItem, toMinor, type OfferSnapshot } from '../lib/offers';
import { getPosterUrl } from '../lib/supabase';
import type { MenuItem, OfferPresentation } from '../types/menu';
import { MenuQuantityControls } from './MenuQuantityControls';

export function DisplayOfferPrice({ price, offer }: { price: number; offer?: OfferPresentation }) {
  return <>
    {offer && <del aria-label={'Original ' + formatPrice(offer.original)} className="mr-1 font-normal opacity-75">{formatPrice(offer.original)}</del>}
    <span>{formatPrice(price)}</span>
  </>;
}

export function OfferBadge({ title }: { title?: string }) {
  return title ? <span className="inline-block max-w-full break-words rounded-md bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-950">{title}</span> : null;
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
  return <section aria-labelledby="menu-offers" className="space-y-3">
    <h2 id="menu-offers" className="text-lg font-bold">Offers and deals</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      {discounts.map(item => (
        <article key={item.id} className="min-w-0 space-y-2 rounded-2xl border border-[#C5A059]/45 p-3">
          <OfferBadge title={item.offer?.title} />
          <h3 className="break-words font-semibold">{item.name}</h3>
          <p><DisplayOfferPrice price={item.price} offer={item.offer} /></p>
          <MenuQuantityControls item={item} quantity={quantities[String(item.id)] ?? 0} onAdd={onAdd} onUpdate={onUpdate} />
        </article>
      ))}
      {bundles.map(bundle => {
        const item = bundleCartItem(bundle);
        const image = getPosterUrl(bundle.poster_path);
        return <article key={item.id} className="min-w-0 space-y-2 rounded-2xl border border-[#C5A059]/45 p-3">
          {image && <img src={image} alt="" loading="lazy" className="h-20 w-24 rounded-lg object-cover" />}
          <OfferBadge title={bundle.badge ?? undefined} />
          <h3 className="break-words font-semibold">{item.name}</h3>
          <BundleContents contents={bundle.contents} />
          <p className="text-sm"><DisplayOfferPrice price={item.price} offer={item.offer} /></p>
          <p className="text-sm font-semibold">Save {formatPrice((toMinor(bundle.separate) - toMinor(bundle.price)) / 100)} vs buying separately</p>
          <MenuQuantityControls item={item} quantity={quantities[String(item.id)] ?? 0} onAdd={onAdd} onUpdate={onUpdate} />
        </article>;
      })}
    </div>
  </section>;
}
