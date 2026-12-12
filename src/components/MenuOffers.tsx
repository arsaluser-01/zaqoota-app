import { useContext } from 'react';
import { getMenuCopy, MenuLanguageContext, useMenuCopy } from '../lib/menuCopy';
import { menuInlineOffersId } from '../lib/useMenuCategoryNavigation';
import type { ReactNode } from 'react';
import { MenuCategorySection, type MenuSectionLayout } from './MenuCategorySection';
import { formatPrice } from '../lib/currency';
import { bundleCartItem, offerSavings, toMinor, type BundleOffer, type OfferSnapshot } from '../lib/offers';
import { DishCardPhoto } from './DishCardPhoto';
import type { MenuItem, OfferPresentation } from '../types/menu';
import { MenuQuantityControls } from './MenuQuantityControls';
import { menuTextAttributes, type MenuLanguage } from '../lib/menuLanguage';
import { BadgePercent, Gift, Sparkles, Tag } from 'lucide-react';

export function DisplayOfferPrice({ price, offer, prominent = false }: {
  price: number; offer?: OfferPresentation; prominent?: boolean;
}) {
  const tr = useMenuCopy();
  const oldPrice = offer && <del aria-label={tr("Original price {price}", { price: formatPrice(offer.original) })} className={prominent ? "font-medium text-[0.78em] text-[#5B665D] dark:text-[#ADBBAF]" : "me-1 font-normal opacity-75"}><bdi>{formatPrice(offer.original)}</bdi></del>;
  const current = <bdi className={prominent ? "font-extrabold text-[#283618] dark:text-[#F6D28D]" : undefined}>{formatPrice(price)}</bdi>;
  if (!prominent) return <>{oldPrice}{current}</>;
  return <span className="inline-flex flex-wrap items-baseline gap-x-1.5 text-base leading-tight sm:text-lg">
    {oldPrice}
    {current}
  </span>;
}

export function OfferBadge({ title }: { title?: string }) {
  return title ? <span className="inline-flex max-w-full items-center gap-1.5 break-words rounded-full border border-[#C5A059]/45 bg-[#C5A059]/15 px-2.5 py-1 text-xs font-extrabold text-[#5A4318] dark:text-[#F3D48B]"><Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{title}</span></span> : null;
}

export function BundleContents({ contents, showHeading = false, language }: {
  contents: NonNullable<OfferPresentation['contents']>; showHeading?: boolean; language?: MenuLanguage;
}) {
  const inheritedLanguage = useContext(MenuLanguageContext);
  const languageInUse = language ?? inheritedLanguage;
  const tr = getMenuCopy(languageInUse);
  if (!contents.length) return null;
  return <div className="min-w-0">
    {showHeading && <p className="mb-1 text-xs font-semibold text-[#526455] dark:text-[#B2C2B1]">{tr("Included in this offer")}</p>}
    <ul className="divide-y divide-[#E6E2D8] dark:divide-[#354337]">
      {contents.map((part, index) => <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-1.5 text-sm" key={index}>
        <bdi className="text-start leading-snug [overflow-wrap:anywhere]">{languageInUse === 'ur' && part.name_ur ? part.name_ur : part.name}</bdi>
        <span className="min-w-6 rounded-md bg-[#F3EFEA] px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-[#435345] dark:bg-[#303D33] dark:text-[#E4D7B6]">
          <span className="sr-only">{tr('{count} included', { count: part.quantity })}</span>
          <span aria-hidden="true">{part.quantity}</span>
        </span>
      </li>)}
    </ul>
  </div>;
}

/** Reuse up to three current dish posters; stale, duplicate and hidden items cannot contribute media. */
function linkedBundleArtwork(bundle: BundleOffer, available: ReadonlyMap<string, MenuItem>) {
  const paths = new Set<string>();
  for (const component of bundle.contents) {
    const dish = component.id ? available.get(component.id) : undefined;
    if (dish?.is_available === false || dish?.is_archived) continue;
    const poster = dish?.poster_path?.trim();
    if (poster) paths.add(poster);
    if (paths.size === 3) break;
  }
  return [...paths];
}

export function bundleArtwork(bundle: BundleOffer, available: ReadonlyMap<string, MenuItem>) {
  const linked = linkedBundleArtwork(bundle, available);
  return linked.length ? linked : bundle.poster_path?.trim() ? [bundle.poster_path.trim()] : [];
}

function OfferArtwork({ paths, unpictured = 0, language = 'original' }: {
  paths: string[]; unpictured?: number; language?: MenuLanguage;
}) {
  const tr = getMenuCopy(language);
  const sources: (string | null)[] = paths.length ? paths : [null];
  return <div data-offer-artwork className="fl-offer-art relative overflow-hidden rounded-xl border border-[#C5A059]/25">
    <div data-offer-photo-grid className={`grid h-28 gap-1 sm:h-32 ${sources.length === 3 ? 'grid-cols-2 grid-rows-2' :
      sources.length === 2 ? 'grid-cols-2 grid-rows-1' : 'grid-cols-1 grid-rows-1'}`}>
      {sources.map((path, index) => <div className={`min-h-0 min-w-0 overflow-hidden ${sources.length === 3 && index === 0 ? 'row-span-2' : ''}`}
        key={path ?? 'placeholder'}><DishCardPhoto posterPath={path} /></div>)}
    </div>
    {unpictured > 0 && <span className="absolute bottom-2 end-2 max-w-[calc(100%-1rem)] rounded-md bg-[#152E2B] px-2 py-1 text-xs font-semibold leading-snug text-white">
      {tr(unpictured === 1 ? '+{count} more dish' : '+{count} more dishes', {count: unpictured})}
    </span>}
  </div>;
}

function activeOfferDishes(snapshot: OfferSnapshot | null, dishes: MenuItem[]) {
  const liveDishIds = new Set((snapshot?.discounts ?? []).map(discount => String(discount.dish_id)));
  return dishes.filter(item => item.offer && liveDishIds.has(String(item.id)) && item.is_available !== false && !item.is_archived);
}

export function hasMenuOffers(snapshot: OfferSnapshot | null, dishes: MenuItem[]) {
  return Boolean(snapshot && (snapshot.bundles.length || activeOfferDishes(snapshot, dishes).length));
}

export function MenuOffers({ snapshot, dishes, quantities, onAdd, onUpdate, language = 'original', inMenu }: {
  snapshot: OfferSnapshot | null; dishes: MenuItem[]; quantities: Record<string, number>; language?: MenuLanguage;
  inMenu?: { layout: MenuSectionLayout; renderDish: (item: MenuItem) => ReactNode };
  onAdd: (item: MenuItem) => void; onUpdate: (id: string | number, quantity: number) => void;
}) {
  const ur = language === 'ur';
  const title = ur ? 'موجودہ آفرز' : 'Current offers';
  const discounts = activeOfferDishes(snapshot, dishes);
  const bundles = snapshot?.bundles ?? [];
  const byId = new Map(dishes.map(dish => [String(dish.id), dish]));
  const count = discounts.length + bundles.length;
  if (!count && inMenu) return null;
  if (!count) return <section aria-labelledby="menu-offers" lang={ur ? 'ur' : undefined} dir={ur ? 'rtl' : undefined}
    className="space-y-2 rounded-2xl border border-[#E6E2D8] p-4 dark:border-[#2F3B32]">
    <h2 id="menu-offers" className="font-heading text-xl font-extrabold">{title}</h2>
    <p>{snapshot ? (ur ? 'اس وقت کوئی آفر دستیاب نہیں ہے۔' : 'There are no active offers right now.')
      : (ur ? 'آفرز کی تصدیق نہیں ہو سکی۔ کچھ دیر بعد دوبارہ دیکھیں۔' : 'Current offers could not be verified. Please check again shortly.')}</p>
  </section>;
  const save = (bundle: BundleOffer) => {
    const savings = offerSavings(toMinor(bundle.separate), toMinor(bundle.price));
    if (!savings) return null;
    const percentage = savings.percent > 0 ? ` (${savings.percent}%)` : '';
    return (ur ? `${formatPrice(savings.minor / 100)} کی بچت` : `Save ${formatPrice(savings.minor / 100)}`) + percentage;
  };
  const bundleCards = bundles.map(bundle => {
        const item = bundleCartItem(bundle);
        const photos = linkedBundleArtwork(bundle, byId);
        const fallback = bundle.poster_path?.trim();
        const unpictured = photos.length ? Math.max(0, bundle.contents.length - photos.length) : 0;
        return <article key={item.id} className={inMenu
          ? "fl-card fl-offer min-w-0 space-y-2 rounded-2xl border border-[#E6E2D8] bg-white p-3 shadow-xs dark:border-[#2F3B32] dark:bg-[#1A201B]"
          : "fl-card fl-offer min-w-0 space-y-2 rounded-2xl border border-[#C5A059]/45 p-3"}>
          <OfferArtwork paths={photos.length ? photos : fallback ? [fallback] : []} unpictured={unpictured} language={language} />
          <div className="min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C5A059]/20 text-[#7A5B22] dark:text-[#F3D48B]"><Gift className="h-5 w-5" aria-hidden="true" /></span><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-widest text-[#636D64] dark:text-[#9BA69C]">{ur ? 'کھانے کا بنڈل' : 'Meal bundle'}</p><OfferBadge title={bundle.badge ?? undefined} /></div></div>{!inMenu && <MenuQuantityControls item={item} quantity={quantities[String(item.id)] ?? 0} onAdd={onAdd} onUpdate={onUpdate} />}</div>
          <div className="flex items-center gap-3">
            <div className="min-w-0"><h3 className="break-words font-heading text-lg font-extrabold">{item.name}</h3><p className="text-xs text-[#636D64] dark:text-[#9BA69C]">{ur ? 'آرڈر کے لیے تیار مجموعہ' : 'A ready-to-order combination'}</p></div>
          </div>
          <BundleContents contents={bundle.contents} showHeading language={language} />
          <div className="flex flex-wrap items-end justify-between gap-2 border-t border-[#C5A059]/25 pt-2"><p className="text-sm font-semibold"><DisplayOfferPrice price={item.price} offer={item.offer} prominent /></p><p className="flex items-center gap-1 text-sm font-extrabold text-[#6D511B] dark:text-[#F3D48B]"><Sparkles className="h-4 w-4" aria-hidden="true" />{save(bundle)}</p>
            {inMenu && <div className="ms-auto"><MenuQuantityControls item={item} quantity={quantities[String(item.id)] ?? 0} onAdd={onAdd} onUpdate={onUpdate} /></div>}
          </div>
          </div>
        </article>;
      });
  if (inMenu) return <MenuCategorySection id={menuInlineOffersId} title={ur ? 'آفرز' : 'Offers'} count={count} layout={inMenu.layout}>
    {discounts.map(inMenu.renderDish)}
    {bundleCards}
  </MenuCategorySection>;
  return <section aria-labelledby="menu-offers" lang={ur ? 'ur' : undefined} dir={ur ? 'rtl' : undefined} className="space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <h2 id="menu-offers" className="font-heading text-xl font-extrabold">{title}</h2>
      <span className="rounded-full border border-[#C5A059]/35 bg-[#C5A059]/10 px-3 py-1 text-xs font-semibold">{ur ? `${count} دستیاب` : `${count} available`}</span>
    </header>
    <div className="grid gap-3 sm:grid-cols-2">
      {discounts.map(item => (
        <article key={item.id} className="fl-card relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-[#C5A059]/55 bg-gradient-to-br from-[#FFF9E8] via-white to-[#EEF3E9] p-4 shadow-sm dark:from-[#29271E] dark:via-[#1A201B] dark:to-[#20291F]">
          <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C5A059]/20 text-[#7A5B22] dark:text-[#F3D48B]"><BadgePercent className="h-5 w-5" aria-hidden="true" /></span><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-widest text-[#636D64] dark:text-[#9BA69C]">{ur ? 'ڈش پر رعایت' : 'Dish deal'}</p><OfferBadge title={item.offer?.title} /></div></div><MenuQuantityControls item={item} quantity={quantities[String(item.id)] ?? 0} onAdd={onAdd} onUpdate={onUpdate} /></div>
          <OfferArtwork paths={item.poster_path?.trim() ? [item.poster_path.trim()] : []} />
          <div className="min-w-0"><h3 className="break-words font-heading text-lg font-extrabold"><bdi {...menuTextAttributes(item.name, item.name_ur)}>{item.name}</bdi></h3><p className="mt-1 text-sm font-semibold text-[#283618] dark:text-[#F5F2EB]"><DisplayOfferPrice price={item.price} offer={item.offer} prominent /></p></div>
        </article>
      ))}
      {bundleCards}
    </div>
  </section>;
}
