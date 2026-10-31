import React, { useState, useEffect, useRef } from 'react';
import { OwnerRestaurant, OwnerBrandingMode } from '../../types/owner';
import { updateRestaurantBranding, uploadBrandingCover } from '../../lib/ownerApi';
import { getCoverUrl, getLogoUrl } from '../../lib/supabase';
import {
  Sparkles,
  Camera,
  CheckCircle2,
  AlertCircle,
  Upload,
  RefreshCw,
  Eye,
  Store,
  Tag,
  Layers,
  UtensilsCrossed,
} from 'lucide-react';

interface OwnerBrandingProps {
  restaurant: OwnerRestaurant;
  onRestaurantUpdated: (updated: OwnerRestaurant) => void;
}

export const OwnerBranding: React.FC<OwnerBrandingProps> = ({
  restaurant,
  onRestaurantUpdated,
}) => {
  const [name, setName] = useState(restaurant.name || '');
  const [slogan, setSlogan] = useState(restaurant.slogan || '');
  const [coverPath, setCoverPath] = useState(restaurant.cover_path || '');
  const [brandingMode, setBrandingMode] = useState<OwnerBrandingMode>(
    restaurant.branding_mode || 'restaurant_first'
  );

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(
    restaurant.cover_path ? getCoverUrl(restaurant.cover_path) : null
  );

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(restaurant.name || '');
    setSlogan(restaurant.slogan || '');
    setCoverPath(restaurant.cover_path || '');
    setBrandingMode(restaurant.branding_mode || 'restaurant_first');
    setCoverPreviewUrl(restaurant.cover_path ? getCoverUrl(restaurant.cover_path) : null);
    setSelectedFile(null);
  }, [restaurant]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Cover photo exceeds 5 MB limit. Please select a smaller image.');
      return;
    }

    setSelectedFile(file);
    const objUrl = URL.createObjectURL(file);
    setCoverPreviewUrl(objUrl);
    setErrorMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Restaurant name is required.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    setSaveSuccess(false);

    try {
      let finalCoverPath = coverPath;

      // If user selected a new file, upload to branding bucket first
      if (selectedFile) {
        const uploadRes = await uploadBrandingCover(restaurant.id, selectedFile);
        if (uploadRes.error || !uploadRes.coverPath) {
          setIsSaving(false);
          setErrorMsg(`Failed to upload cover image: ${uploadRes.error || 'Upload failed'}`);
          return;
        }
        finalCoverPath = uploadRes.coverPath;
        setCoverPath(uploadRes.coverPath);
      }

      // Update restaurant branding configuration
      const { data, error } = await updateRestaurantBranding(restaurant.id, {
        name: name.trim(),
        slogan: slogan.trim() || null,
        cover_path: finalCoverPath || null,
        branding_mode: brandingMode,
      });

      if (error || !data) {
        setIsSaving(false);
        setErrorMsg(`Failed to update branding settings: ${error || 'Unknown error'}`);
        return;
      }

      onRestaurantUpdated(data);
      setSelectedFile(null);
      setIsSaving(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: any) {
      setIsSaving(false);
      setErrorMsg(err?.message || 'Failed to save branding settings.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl p-5 sm:p-6 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-[#283618] text-[#FAF8F5] dark:bg-[#C5A059] dark:text-[#131714]">
                <Sparkles className="w-4 h-4" />
              </span>
              <h2 className="text-xl font-black text-[#1C2520] dark:text-[#F5F2EB] font-heading tracking-tight">
                Branding & Cover Settings
              </h2>
            </div>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 max-w-xl leading-relaxed">
              Customize how customers experience your restaurant identity, cover imagery, slogan, and campaign presentation mode.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#636D64] dark:text-[#9BA69C] bg-[#F3EFEA] dark:bg-[#242D26] px-3 py-1 rounded-full border border-[#E6E2D8] dark:border-[#2F3B32]">
              Restaurant ID: {restaurant.public_code}
            </span>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2.5 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Branding settings and presentation mode successfully updated!</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-[#C8372D]/10 border border-[#C8372D]/30 text-[#C8372D] text-xs font-semibold flex items-start gap-2.5 shadow-2xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Presentation Modes Section */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#C5A059]" />
              <span>Menu Presentation Mode *</span>
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-0.5">
              Select how your cover and promotions are arranged on the customer mobile menu.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Mode 1: restaurant_first */}
            <label
              className={`relative rounded-2xl border p-4 cursor-pointer flex flex-col justify-between transition-all ${
                brandingMode === 'restaurant_first'
                  ? 'border-[#283618] dark:border-[#C5A059] ring-2 ring-[#283618]/15 dark:ring-[#C5A059]/20 bg-[#F3EFEA]/60 dark:bg-[#242D26]'
                  : 'border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#636D64] dark:hover:border-[#9BA69C]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059] bg-[#C5A059]/10 px-2 py-0.5 rounded-full inline-block">
                    Classic
                  </span>
                  <h4 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
                    Restaurant First
                  </h4>
                </div>
                <input
                  type="radio"
                  name="branding_mode"
                  value="restaurant_first"
                  checked={brandingMode === 'restaurant_first'}
                  onChange={() => setBrandingMode('restaurant_first')}
                  className="mt-1 text-[#283618] dark:text-[#C5A059] focus:ring-[#C5A059]"
                />
              </div>
              <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-2.5 leading-relaxed">
                Prominently displays your restaurant cover, logo, name, and slogan. Active promotions appear in an elegant highlight banner below.
              </p>
            </label>

            {/* Mode 2: promotion_first */}
            <label
              className={`relative rounded-2xl border p-4 cursor-pointer flex flex-col justify-between transition-all ${
                brandingMode === 'promotion_first'
                  ? 'border-[#283618] dark:border-[#C5A059] ring-2 ring-[#283618]/15 dark:ring-[#C5A059]/20 bg-[#F3EFEA]/60 dark:bg-[#242D26]'
                  : 'border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#636D64] dark:hover:border-[#9BA69C]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059] bg-[#C5A059]/10 px-2 py-0.5 rounded-full inline-block">
                    Campaigns
                  </span>
                  <h4 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
                    Promotion First
                  </h4>
                </div>
                <input
                  type="radio"
                  name="branding_mode"
                  value="promotion_first"
                  checked={brandingMode === 'promotion_first'}
                  onChange={() => setBrandingMode('promotion_first')}
                  className="mt-1 text-[#283618] dark:text-[#C5A059] focus:ring-[#C5A059]"
                />
              </div>
              <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-2.5 leading-relaxed">
                Spotlights active campaigns and specials with an immersive full-width hero banner. Restaurant info is neatly condensed into a top bar.
              </p>
            </label>

            {/* Mode 3: combined */}
            <label
              className={`relative rounded-2xl border p-4 cursor-pointer flex flex-col justify-between transition-all ${
                brandingMode === 'combined'
                  ? 'border-[#283618] dark:border-[#C5A059] ring-2 ring-[#283618]/15 dark:ring-[#C5A059]/20 bg-[#F3EFEA]/60 dark:bg-[#242D26]'
                  : 'border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#636D64] dark:hover:border-[#9BA69C]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#C5A059] bg-[#C5A059]/10 px-2 py-0.5 rounded-full inline-block">
                    Integrated
                  </span>
                  <h4 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
                    Combined
                  </h4>
                </div>
                <input
                  type="radio"
                  name="branding_mode"
                  value="combined"
                  checked={brandingMode === 'combined'}
                  onChange={() => setBrandingMode('combined')}
                  className="mt-1 text-[#283618] dark:text-[#C5A059] focus:ring-[#C5A059]"
                />
              </div>
              <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-2.5 leading-relaxed">
                Blends restaurant identity with an embedded promotional highlight badge inside a unified heritage header without duplicate identity.
              </p>
            </label>
          </div>
        </div>

        {/* Identity & Text Details */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading flex items-center gap-2">
              <Store className="w-4 h-4 text-[#C5A059]" />
              <span>Identity & Slogan</span>
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-0.5">
              The primary name and optional slogan shown to customers on digital menus.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="branding-name"
                className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1"
              >
                Restaurant Name *
              </label>
              <input
                id="branding-name"
                type="text"
                required
                disabled={isSaving}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. White Castle"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F3EFEA]/50 dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] focus:outline-none focus:border-[#C5A059]"
              />
            </div>

            <div>
              <label
                htmlFor="branding-slogan"
                className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1"
              >
                Restaurant Slogan / Subtitle (Optional)
              </label>
              <input
                id="branding-slogan"
                type="text"
                disabled={isSaving}
                value={slogan}
                onChange={(e) => setSlogan(e.target.value)}
                placeholder="e.g. Crafted flavors & 3D culinary exploration"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F3EFEA]/50 dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] focus:outline-none focus:border-[#C5A059]"
              />
              <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] mt-1">
                If left empty, a discreet menu descriptor will be used. No invented claims are generated.
              </p>
            </div>
          </div>
        </div>

        {/* Cover Photo Upload & Custom Path */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#C5A059]" />
              <span>Cover Photo</span>
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-0.5">
              Atmospheric banner shown behind your restaurant name. Upload an image or specify a storage path in the branding bucket.
            </p>
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={handleFileChange}
            className="hidden"
            disabled={isSaving}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            {/* Image Preview Box */}
            <div className="relative aspect-video rounded-2xl overflow-hidden border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#182019] flex items-center justify-center shadow-xs">
              {coverPreviewUrl ? (
                <>
                  <img
                    src={coverPreviewUrl}
                    alt="Cover preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#182019]/80 to-transparent pointer-events-none" />
                  <span className="absolute bottom-2 left-2 text-[10px] font-bold text-[#EADCB9] bg-[#182019]/80 px-2 py-0.5 rounded backdrop-blur-xs">
                    {selectedFile ? 'Selected File (Pending Save)' : 'Current Cover Image'}
                  </span>
                </>
              ) : (
                <div className="text-center p-4 text-[#EADCB9]/80">
                  <Camera className="w-8 h-8 mx-auto text-[#C5A059]/60 mb-1" />
                  <span className="text-xs font-semibold block">No custom cover image</span>
                  <span className="text-[10px] text-[#EADCB9]/60 mt-0.5 block">
                    Atmospheric culinary gradient used as polished fallback
                  </span>
                </div>
              )}
            </div>

            {/* Upload & Path Controls */}
            <div className="space-y-3">
              <div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSaving}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#283618] dark:border-[#C5A059] bg-[#283618] hover:bg-[#354720] text-[#FAF8F5] dark:bg-[#C5A059] dark:hover:bg-[#d6b168] dark:text-[#131714] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 shadow-xs disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{coverPreviewUrl ? 'Upload New Cover Photo' : 'Choose Cover Photo'}</span>
                </button>
                <p className="text-[10px] text-[#636D64] dark:text-[#9BA69C] mt-1.5 text-center">
                  Supports JPG, PNG, WebP up to 5 MB. Stored in public branding bucket under restaurant scope.
                </p>
              </div>

              {coverPath && (
                <div>
                  <label
                    htmlFor="branding-cover-path"
                    className="block text-[11px] font-semibold text-[#636D64] dark:text-[#9BA69C] mb-1"
                  >
                    Storage Path
                  </label>
                  <input
                    id="branding-cover-path"
                    type="text"
                    disabled={isSaving}
                    value={coverPath}
                    onChange={(e) => {
                      setCoverPath(e.target.value);
                      if (e.target.value) {
                        setCoverPreviewUrl(getCoverUrl(e.target.value));
                      }
                    }}
                    placeholder="e.g. uuid/cover/12345.webp"
                    className="w-full min-h-[38px] px-3 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F3EFEA]/40 dark:bg-[#242D26] text-xs text-[#1C2520] dark:text-[#F5F2EB] focus:outline-none focus:border-[#C5A059]"
                  />
                </div>
              )}

              {coverPreviewUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setCoverPath('');
                    setCoverPreviewUrl(null);
                  }}
                  disabled={isSaving}
                  className="text-xs text-[#C8372D] hover:underline font-semibold cursor-pointer block"
                >
                  Remove custom cover & use fallback gradient
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Customer Header Preview */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl p-5 sm:p-6 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#C5A059]" />
              <span>Live Customer Header Preview</span>
            </h3>
            <span className="text-[10px] font-bold text-[#C5A059] uppercase tracking-wide">
              Mode: {brandingMode}
            </span>
          </div>
          <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">
            Interactive simulation of how customers will see your header on mobile devices.
          </p>

          <div className="max-w-md mx-auto rounded-2xl overflow-hidden border border-[#C5A059]/40 shadow-lg bg-[#182019] text-[#FAF8F5]">
            <div className="relative min-h-[140px] p-4 flex flex-col justify-between">
              {coverPreviewUrl ? (
                <div
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url("${coverPreviewUrl}")` }}
                />
              ) : (
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-overlay"
                  style={{
                    backgroundImage:
                      'url("https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80")',
                  }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-[#182019]/75 via-[#182019]/85 to-[#131714]" />

              <div className="relative z-10 flex items-center justify-between text-xs">
                <span className="px-2 py-0.5 rounded-full bg-[#283618] text-[#EADCB9] text-[10px] font-bold border border-[#C5A059]/40">
                  Table Preview
                </span>
                <span className="text-[10px] text-[#C5A059] font-bold">Interactive 3D Menu</span>
              </div>

              <div className="relative z-10 pt-4">
                <h4 className="text-lg font-extrabold text-[#FAF8F5] font-heading leading-tight capitalize">
                  {name || 'Restaurant Name'}
                </h4>
                <p className="text-xs text-[#EADCB9]/90 font-medium mt-0.5">
                  {slogan || 'Interactive 3D Table Menu · Curated Selection'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="py-3 px-6 rounded-2xl bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#d6b168] text-[#FAF8F5] dark:text-[#131714] text-sm font-extrabold flex items-center gap-2 cursor-pointer transition-all active:scale-95 shadow-md disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Saving Branding...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Save Branding Changes</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
