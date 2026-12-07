import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';

// Keep the existing persisted opt-in. Missing/unknown values never opt a restaurant in.
export function dish3DCoBrandEnabled(brandingMode?: string | null) {
  return brandingMode === 'zaqoota_first';
}

export function isDish3DBrandingVisible(
  viewMode: 'photos' | '3d', modelReady: boolean, modelUrl: string | null, hasError: boolean,
) {
  return viewMode === '3d' && modelReady && Boolean(modelUrl) && !hasError;
}

function RestaurantMark({ logoUrl }: { logoUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  return <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#152E2B]/15 bg-white text-[#152E2B] dark:border-[#F6C66A]/25 dark:bg-[#152E2B] dark:text-[#F6C66A]">
    {logoUrl && !failed
      ? <img src={logoUrl} alt="" width={32} height={32} onError={() => setFailed(true)} className="h-full w-full object-contain" />
      : <UtensilsCrossed size={15} aria-hidden="true" />}
  </span>;
}

export function Dish3DBranding({
  restaurantName, logoUrl, brandingMode,
}: {
  restaurantName: string; logoUrl: string | null; brandingMode?: string | null;
}) {
  const name = restaurantName.trim();
  if (!name) return null;

  return <div role="group" aria-label="3D preview identity" className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-[#152E2B]/12 bg-[#F8F3E8] px-2.5 py-2 text-[#152E2B] dark:border-[#F6C66A]/20 dark:bg-[#152E2B] dark:text-[#F8F3E8]">
    <div className="flex min-w-0 flex-1 basis-28 items-center gap-2">
      <RestaurantMark key={logoUrl ?? ''} logoUrl={logoUrl} />
      <p dir="auto" className="min-w-0 break-words text-xs font-semibold [overflow-wrap:anywhere]">{name}</p>
    </div>
    {dish3DCoBrandEnabled(brandingMode) && <p className="text-[11px] text-[#253B31] dark:text-[#F6C66A]">Powered by <strong>FoodLantern</strong></p>}
  </div>;
}
