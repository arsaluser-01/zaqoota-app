import React, { useState } from 'react';
import { Dish3DBranding, dish3DCoBrandEnabled } from '../Dish3DBranding';
import { OwnerRestaurant } from '../../types/owner';
import { updateRestaurantBranding, uploadBrandingImage } from '../../lib/ownerApi';
import { getLogoUrl, getCoverUrl } from '../../lib/supabase';
import {
  Palette,
  Image,
  Upload,
  Check,
  AlertCircle,
  Sparkles,
  UtensilsCrossed,
  Share2,
  Trash2,
  Eye,
} from 'lucide-react';

interface OwnerBrandingSectionProps {
  restaurant: OwnerRestaurant;
  onRestaurantUpdated: (updated: OwnerRestaurant) => void;
}

export const OwnerBrandingSection: React.FC<OwnerBrandingSectionProps> = (props) => (
  <OwnerBrandingEditor key={props.restaurant.id} {...props} />
);

const OwnerBrandingEditor: React.FC<OwnerBrandingSectionProps> = ({
  restaurant,
  onRestaurantUpdated,
}) => {
  const [slogan, setSlogan] = useState(restaurant.slogan || '');
  const [brandingMode, setBrandingMode] = useState<'restaurant_first' | 'zaqoota_first'>(
    dish3DCoBrandEnabled(restaurant.branding_mode) ? 'zaqoota_first' : 'restaurant_first'
  );
  const [logoPath, setLogoPath] = useState<string | null>(restaurant.logo_path || null);
  const [coverPath, setCoverPath] = useState<string | null>(restaurant.cover_path || null);

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const logoUrl = getLogoUrl(logoPath);
  const coverUrl = getCoverUrl(coverPath);

  // Handle Logo Upload
  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'Please select a valid image file (PNG, JPG, WebP).' });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Logo file size must be under 5 MB.' });
      return;
    }

    setIsUploadingLogo(true);
    setFeedback(null);

    const { storagePath, error } = await uploadBrandingImage(restaurant.id, file, 'logo');
    setIsUploadingLogo(false);

    if (error || !storagePath) {
      setFeedback({ type: 'error', message: `Failed to upload logo: ${error || 'Unknown error'}` });
    } else {
      setLogoPath(storagePath);
      setFeedback({ type: 'success', message: 'Logo uploaded. Click "Save Branding" to apply.' });
    }
  };

  // Handle Cover Photo Upload
  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'Please select a valid image file (PNG, JPG, WebP).' });
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Cover image size must be under 8 MB.' });
      return;
    }

    setIsUploadingCover(true);
    setFeedback(null);

    const { storagePath, error } = await uploadBrandingImage(restaurant.id, file, 'cover');
    setIsUploadingCover(false);

    if (error || !storagePath) {
      setFeedback({ type: 'error', message: `Failed to upload cover banner: ${error || 'Unknown error'}` });
    } else {
      setCoverPath(storagePath);
      setFeedback({ type: 'success', message: 'Cover banner uploaded. Click "Save Branding" to apply.' });
    }
  };

  // Save All Branding Changes
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    const { data, error } = await updateRestaurantBranding(restaurant.id, {
      slogan: slogan.trim() || null,
      branding_mode: brandingMode,
      logo_path: logoPath,
      cover_path: coverPath,
    });

    setIsSaving(false);

    if (error || !data) {
      setFeedback({ type: 'error', message: `Failed to save branding: ${error || 'Unknown error'}` });
    } else {
      setFeedback({ type: 'success', message: 'Restaurant branding saved successfully!' });
      onRestaurantUpdated(data);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Card */}
      <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border p-5 sm:p-6 rounded-3xl shadow-xs transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base flex items-center justify-center">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-ink dark:text-cream font-heading">
              Restaurant Branding & Identity
            </h2>
            <p className="text-xs text-ink-muted dark:text-cream-muted">
              Set your public menu cover, logo and tagline. Choose whether to add a small Daavaro credit to eligible in-browser 3D previews.
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Notice */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl flex items-start gap-3 text-xs border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30'
              : 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/30'
          }`}
        >
          {feedback.type === 'success' ? (
            <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span className="flex-1 font-medium">{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-inherit hover:opacity-75 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Grid: Form Controls + Customer menu header preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Form Controls */}
        <form
          onSubmit={handleSave}
          className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border p-5 sm:p-6 rounded-3xl shadow-xs space-y-5"
        >
          {/* Restaurant Slogan */}
          <div>
            <label
              htmlFor="branding-slogan"
              className="block text-xs font-bold text-ink dark:text-cream mb-1.5"
            >
              Tagline / Slogan
            </label>
            <input
              id="branding-slogan"
              type="text"
              value={slogan}
              onChange={(e) => setSlogan(e.target.value)}
              placeholder="e.g. Artisanal Hearth, Flame & Flavor"
              disabled={isSaving}
              className="w-full min-h-[44px] px-3.5 text-xs sm:text-sm rounded-xl bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border text-ink dark:text-cream placeholder:text-ink-muted focus:outline-none focus:border-brass"
            />
            <p className="text-[11px] text-ink-muted dark:text-cream-muted mt-1">
              Displayed prominently underneath your restaurant name in the customer menu header.
            </p>
          </div>

          {/* Menu and 3D presentation */}
          <div>
            <label className="block text-xs font-bold text-ink dark:text-cream mb-1.5">
              Menu and 3D presentation
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setBrandingMode('restaurant_first')}
                aria-pressed={brandingMode === 'restaurant_first'}
                disabled={isSaving}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  brandingMode === 'restaurant_first'
                    ? 'border-olive-deep dark:border-brass bg-paper-subtle dark:bg-night-subtle shadow-2xs'
                    : 'border-paper-border dark:border-night-border bg-paper-base dark:bg-[#151A16] hover:border-brass/50'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-ink dark:text-cream">
                    Restaurant-First
                  </span>
                  {brandingMode === 'restaurant_first' && (
                    <span className="w-2 h-2 rounded-full bg-olive-deep dark:bg-brass" />
                  )}
                </div>
                <p className="text-[10px] text-ink-muted dark:text-cream-muted leading-snug">
                  Your name and logo lead the menu and inline 3D preview, without an added platform credit in the viewer.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setBrandingMode('zaqoota_first')}
                aria-pressed={brandingMode === 'zaqoota_first'}
                disabled={isSaving}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  brandingMode === 'zaqoota_first'
                    ? 'border-olive-deep dark:border-brass bg-paper-subtle dark:bg-night-subtle shadow-2xs'
                    : 'border-paper-border dark:border-night-border bg-paper-base dark:bg-[#151A16] hover:border-brass/50'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-ink dark:text-cream">
                    Co-Branded 3D
                  </span>
                  {brandingMode === 'zaqoota_first' && (
                    <span className="w-2 h-2 rounded-full bg-olive-deep dark:bg-brass" />
                  )}
                </div>
                <p className="text-[10px] text-ink-muted dark:text-cream-muted leading-snug">
                  Your name and logo still lead. A small Powered by Daavaro credit appears below a loaded inline 3D model.
                </p>
              </button>
            </div>
            <p className="mt-2 text-[11px] text-ink-muted dark:text-cream-muted">
              Co-branding does not unlock 3D or AR. Availability depends on your package and dish model. This credit stays in the web viewer, not in your device’s native camera preview.
            </p>
          </div>

          {/* Logo Upload Section */}
          <div className="pt-2 border-t border-paper-border dark:border-night-border">
            <label className="block text-xs font-bold text-ink dark:text-cream mb-1.5">
              Restaurant Logo (Square / Circular)
            </label>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo preview" className="w-full h-full object-cover" />
                ) : (
                  <UtensilsCrossed className="w-6 h-6 text-ink-muted dark:text-cream-muted" />
                )}
              </div>

              <div className="flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <label className="min-h-[38px] px-3.5 bg-paper-base hover:bg-paper-subtle dark:bg-night-subtle dark:hover:bg-night-border text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs">
                    <Upload className="w-3.5 h-3.5 text-brass" />
                    <span>{isUploadingLogo ? 'Uploading...' : 'Choose Logo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoFileChange}
                      disabled={isUploadingLogo || isSaving}
                      className="hidden"
                    />
                  </label>
                  {logoPath && (
                    <button
                      type="button"
                      onClick={() => setLogoPath(null)}
                      className="min-h-[38px] px-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl cursor-pointer"
                      title="Remove logo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-ink-muted dark:text-cream-muted">
                  Recommended: 400×400px square image in PNG or JPG format (max 5 MB).
                </p>
              </div>
            </div>
          </div>

          {/* Hero Banner / Cover Image Upload Section */}
          <div className="pt-2 border-t border-paper-border dark:border-night-border">
            <label className="block text-xs font-bold text-ink dark:text-cream mb-1.5">
              Hero Cover Banner
            </label>
            <div className="space-y-2.5">
              <div className="w-full h-28 rounded-2xl bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border overflow-hidden relative shadow-2xs">
                {coverUrl ? (
                  <img src={coverUrl} alt="Cover preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-ink-muted dark:text-cream-muted p-3 text-center">
                    <Image className="w-6 h-6 mb-1 text-brass" />
                    <span className="text-[11px] font-medium">No custom banner set (using atmospheric heritage fallback)</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="min-h-[38px] px-3.5 bg-paper-base hover:bg-paper-subtle dark:bg-night-subtle dark:hover:bg-night-border text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs">
                  <Upload className="w-3.5 h-3.5 text-brass" />
                  <span>{isUploadingCover ? 'Uploading...' : 'Upload New Cover Banner'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleCoverFileChange}
                    disabled={isUploadingCover || isSaving}
                    className="hidden"
                  />
                </label>
                {coverPath && (
                  <button
                    type="button"
                    onClick={() => setCoverPath(null)}
                    className="min-h-[38px] px-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl cursor-pointer"
                    title="Remove cover"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-ink-muted dark:text-cream-muted">
                Recommended: 16:9 or 21:9 landscape photo of your dining space or signature spread (max 8 MB).
              </p>
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-3">
            <button
              type="submit"
              disabled={isSaving || isUploadingLogo || isUploadingCover}
              className="w-full min-h-[48px] bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all shadow-xs active:scale-[0.99] disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isSaving ? 'Saving Changes...' : 'Save Branding Changes'}</span>
            </button>
          </div>
        </form>

        {/* Customer menu header preview */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-brass" />
            <h3 className="text-xs font-bold text-ink dark:text-cream uppercase tracking-wider font-heading">
              Customer menu header preview
            </h3>
          </div>

          <div className="border border-paper-border dark:border-night-border rounded-3xl overflow-hidden shadow-sm bg-[#182019] text-paper-base">
            <div className="relative min-h-[170px] w-full flex flex-col justify-between p-4">
              {/* Background Cover */}
              {coverUrl && <div className="absolute inset-0 bg-cover bg-center opacity-45"
                style={{ backgroundImage: `url("${coverUrl}")` }} />}
              <div className="absolute inset-0 bg-gradient-to-b from-[#182019]/80 via-[#182019]/85 to-night-base" />

              {/* Preview Top Bar */}
              <div className="relative z-10 flex items-center justify-between">
                {brandingMode === 'zaqoota_first' ? (
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-olive-deep/80 border border-brass/40 text-brass-light text-[10px] font-bold tracking-wider uppercase">
                    <Sparkles className="w-2.5 h-2.5 text-brass" />
                    <span>Daavaro 3D Dining</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-olive-deep/70 border border-brass/30 text-brass-light text-[11px] font-medium">
                    <Sparkles className="w-3 h-3 text-brass" />
                    <span>Explore our menu</span>
                  </div>
                )}

                <div className="p-1.5 rounded-full bg-olive-deep/80 text-brass-light text-[10px] font-semibold flex items-center gap-1 border border-brass/30">
                  <Share2 className="w-3 h-3 text-brass" />
                  <span>Share</span>
                </div>
              </div>

              {/* Preview Bottom Brand Identity */}
              <div className="relative z-10 pt-4 flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-olive-deep border-2 border-brass/60 flex items-center justify-center overflow-hidden shrink-0 shadow-md">
                  {logoUrl ? (
                    <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" />
                  ) : (
                    <UtensilsCrossed className="w-5 h-5 text-brass" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h4 className="text-lg font-extrabold text-paper-base truncate font-heading leading-tight capitalize">
                    {restaurant.name}
                  </h4>
                  <p className="text-xs text-brass-light font-medium tracking-wide mt-0.5 truncate">
                    {slogan.trim() || 'Interactive 3D Table Menu · Curated Selection'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3 bg-night-base border-t border-night-border text-center text-[11px] text-cream-muted">
              Preview of your unsaved edits on <code className="text-brass">/m/{restaurant.public_code}</code>
            </div>
          </div>
          <section aria-label="Inline 3D branding preview" className="rounded-2xl border border-paper-border p-3 dark:border-night-border">
            <h3 className="text-xs font-bold text-ink dark:text-cream">Inline 3D branding preview</h3>
            <p className="mt-1 text-[11px] text-ink-muted dark:text-cream-muted">
              This strip sits below the model after it loads. Save Branding Changes to apply it. QR menus still show the table number in the header.
            </p>
            <Dish3DBranding restaurantName={restaurant.name} logoUrl={logoUrl} brandingMode={brandingMode} />
          </section>
        </div>
      </div>
    </div>
  );
};
