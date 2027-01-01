import React, { useState, useEffect, useCallback, useId, useLayoutEffect, useRef } from 'react';
import { activateModal } from '../../lib/modalLifecycle';
import { OwnerRestaurant, OwnerPromotion } from '../../types/owner';
import {
  fetchOwnerPromotions,
  createOwnerPromotion,
  togglePromotionActive,
  deleteOwnerPromotion,
  uploadBrandingImage,
} from '../../lib/ownerApi';
import { getPromotionImageUrl } from '../../lib/supabase';
import { visiblePromotionLimit } from '../PromotionsBanner';
import {
  Tag,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Upload,
  RefreshCw,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';

interface OwnerPromotionsSectionProps {
  restaurant: OwnerRestaurant;
}

export const OwnerPromotionsSection: React.FC<OwnerPromotionsSectionProps> = ({ restaurant }) => {
  const [promotions, setPromotions] = useState<OwnerPromotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal State for adding a promotion
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newImagePath, setNewImagePath] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const createId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    if (!isModalOpen || !dialogRef.current) return;
    return activateModal(dialogRef.current, '[data-promotion-title]', '[data-add-promotion]');
  }, [isModalOpen]);

  function openCreate(event: React.MouseEvent<HTMLButtonElement>) {
    event.currentTarget.focus({ preventScroll: true });
    setIsModalOpen(true);
  }

  // Load Promotions
  const loadPromotions = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await fetchOwnerPromotions(restaurant.id);
    setLoading(false);
    if (error) {
      setErrorMsg(error);
    } else {
      setPromotions(data);
    }
  }, [restaurant.id]);

  useEffect(() => {
    loadPromotions();
  }, [loadPromotions]);

  // Handle Image Upload for new promo
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Promotion image must be under 5 MB.');
      return;
    }

    setIsUploadingImage(true);
    setErrorMsg(null);

    const { storagePath, error } = await uploadBrandingImage(restaurant.id, file, 'promo');
    setIsUploadingImage(false);

    if (error || !storagePath) {
      setErrorMsg(`Failed to upload promotion image: ${error || 'Unknown error'}`);
    } else {
      setNewImagePath(storagePath);
    }
  };

  // Create Promotion
  const handleCreatePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setErrorMsg('Promotion title is required.');
      return;
    }
    // The database refuses a promotion with neither an image nor a linked dish.
    if (!newImagePath) {
      setErrorMsg('Choose a banner image for this promotion.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    const { data, error } = await createOwnerPromotion(
      restaurant.id,
      newTitle,
      newSubtitle.trim() || null,
      newImagePath,
      promotions.length + 1
    );

    setIsSubmitting(false);

    if (error || !data) {
      setErrorMsg(`Failed to create promotion: ${error || 'Unknown error'}`);
    } else {
      setPromotions((prev) => [...prev, data]);
      setSuccessMsg('Menu banner promotion created.');
      setTimeout(() => setSuccessMsg(null), 3000);
      setIsModalOpen(false);
      setNewTitle('');
      setNewSubtitle('');
      setNewImagePath(null);
    }
  };

  // Toggle Active State
  const handleToggleActive = async (promo: OwnerPromotion) => {
    const nextState = !promo.is_active;

    // Optimistic update
    setPromotions((prev) =>
      prev.map((p) => (p.id === promo.id ? { ...p, is_active: nextState } : p))
    );

    const { error } = await togglePromotionActive(promo.id, restaurant.id, nextState);
    if (error) {
      // Revert on failure
      setPromotions((prev) =>
        prev.map((p) => (p.id === promo.id ? { ...p, is_active: promo.is_active } : p))
      );
      setErrorMsg(`Failed to toggle promotion: ${error}`);
    }
  };

  // Delete Promotion
  const handleDeletePromotion = async (promoId: string) => {
    if (!window.confirm('Are you sure you want to delete this promotion?')) return;

    // Optimistic update
    setPromotions((prev) => prev.filter((p) => p.id !== promoId));

    const { error } = await deleteOwnerPromotion(promoId, restaurant.id);
    if (error) {
      setErrorMsg(`Failed to delete promotion: ${error}`);
      loadPromotions();
    } else {
      setSuccessMsg('Promotion deleted successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Card */}
      <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border p-5 sm:p-6 rounded-3xl shadow-xs transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base flex items-center justify-center">
            <Tag className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-ink dark:text-cream font-heading">
              Menu banner promotions
            </h2>
            <p className="mt-1 text-xs">Publish or pause messages on the guest menu. Use Offers to configure deals, bundles and prices.</p>
            <p className="text-xs text-ink-muted dark:text-cream-muted">
              Broadcast seasonal specials, tasting menus, and discounts directly to diners on their phones.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadPromotions}
            disabled={loading}
            className="min-h-[42px] px-3.5 bg-paper-base hover:bg-paper-subtle dark:bg-night-subtle dark:hover:bg-night-border text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Refresh promotions"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            data-add-promotion
            className="min-h-[42px] px-4 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Promotion</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      {errorMsg && !isModalOpen && (
        <div className="p-4 rounded-2xl bg-rose-500/10 text-rose-800 dark:text-rose-300 border border-rose-500/30 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span role="alert">{errorMsg}</span>
          </div>
          <button type="button" aria-label="Dismiss promotion error" onClick={() => setErrorMsg(null)} className="min-h-11 min-w-11 cursor-pointer">✕</button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span role="status">{successMsg}</span>
          </div>
          <button type="button" aria-label="Dismiss promotion confirmation" onClick={() => setSuccessMsg(null)} className="min-h-11 min-w-11 cursor-pointer">✕</button>
        </div>
      )}

      {/* Promotions List */}
      <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-3xl p-5 sm:p-6 shadow-xs">
        {loading ? (
          <div className="text-center py-12 text-xs text-ink-muted dark:text-cream-muted space-y-2">
            <div className="w-7 h-7 border-2 border-brass border-t-transparent rounded-full animate-spin mx-auto" />
            <p>Loading promotions...</p>
          </div>
        ) : promotions.length === 0 ? (
          <div className="text-center py-12 px-4 space-y-3">
            <div className="w-12 h-12 rounded-full bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border flex items-center justify-center mx-auto text-ink-muted dark:text-cream-muted">
              <Tag className="w-6 h-6 text-brass" />
            </div>
            <p className="text-sm font-bold font-heading text-ink dark:text-cream">
              No menu banner promotions yet
            </p>
            <p className="text-xs text-ink-muted dark:text-cream-muted max-w-sm mx-auto">
              Create a special offer, weekend combo, or seasonal highlight to feature at the top of your digital menu.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-2 min-h-[40px] px-4 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs rounded-xl inline-flex items-center gap-2 cursor-pointer transition-all shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Create Your First Promotion</span>
            </button>
          </div>
        ) : (
          <>
          {promotions.filter(promo => promo.is_active).length > visiblePromotionLimit && (
            <p role="status" className="mb-2 rounded-xl border border-brass/50 bg-brass/10 p-3 text-sm">
              Guests see only the first {visiblePromotionLimit} active promotions. Pause one to show the next.
            </p>
          )}
          <div className="divide-y divide-paper-border dark:divide-night-border">
            {promotions.map((promo) => {
              const imgUrl = getPromotionImageUrl(promo.image_path);
              return (
                <div
                  key={promo.id}
                  className={`py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity ${
                    !promo.is_active ? 'opacity-60' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-16 h-16 rounded-2xl overflow-hidden bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border shrink-0 flex items-center justify-center">
                      {imgUrl ? (
                        <img src={imgUrl} alt={promo.title} className="w-full h-full object-cover" />
                      ) : (
                        <Tag className="w-6 h-6 text-brass" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-ink dark:text-cream font-heading truncate">
                          {promo.title}
                        </h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            promo.is_active
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {promo.is_active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      {promo.subtitle && (
                        <p className="text-xs text-ink-muted dark:text-cream-muted mt-0.5 line-clamp-1">
                          {promo.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(promo)}
                      aria-label={(promo.is_active ? 'Pause promotion: ' : 'Activate promotion: ') + promo.title}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        promo.is_active
                          ? 'border-paper-border dark:border-night-border text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'
                          : 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base'
                      }`}
                    >
                      {promo.is_active ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Activate</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeletePromotion(promo.id)}
                      className="min-h-[38px] px-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl cursor-pointer transition-colors"
                      aria-label={'Delete promotion: ' + promo.title}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          </>
        )}
      </div>

      {/* Create Promotion Modal */}
      {isModalOpen && (
        <dialog
          ref={dialogRef}
          aria-modal="true"
          aria-labelledby={createId + '-heading'}
          onCancel={event => { event.preventDefault(); if (!isSubmitting) setIsModalOpen(false); }}
          onPointerDown={event => {
            if (event.target !== event.currentTarget || isSubmitting) return;
            const box = event.currentTarget.getBoundingClientRect();
            if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
              setIsModalOpen(false);
            }
          }}
          className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-3xl border border-paper-border bg-paper-base p-5 text-ink shadow-2xl backdrop:bg-night-base/60 sm:p-6 dark:border-night-border dark:bg-night-panel dark:text-cream"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-paper-border dark:border-night-border">
              <h3 id={createId + '-heading'} className="text-base font-bold font-heading">Add menu banner promotion</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close promotion form"
                disabled={isSubmitting}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-ink-muted hover:text-ink dark:text-cream-muted dark:hover:text-cream cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePromotion} className="space-y-4">
              {errorMsg && <p role="alert" className="rounded-xl border border-rose-500/30 p-3 text-sm text-rose-800 dark:text-rose-300">{errorMsg}</p>}
              <div>
                <label htmlFor={createId + '-title'} className="block text-xs font-bold mb-1">Promotion Title *</label>
                <input
                  id={createId + '-title'}
                  data-promotion-title
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Chef's Weekend Tasting Menu"
                  disabled={isSubmitting}
                  className="w-full min-h-[42px] px-3.5 text-xs sm:text-sm rounded-xl bg-paper-card dark:bg-night-subtle border border-paper-border dark:border-night-border text-ink dark:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#286855] dark:focus-visible:outline-[#F6C66A]"
                />
              </div>

              <div>
                <label htmlFor={createId + '-subtitle'} className="block text-xs font-bold mb-1">Subtitle / Details (optional)</label>
                <input
                  id={createId + '-subtitle'}
                  type="text"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="e.g. Complimentary beverage pairing with every Signature entrée"
                  disabled={isSubmitting}
                  className="w-full min-h-[42px] px-3.5 text-xs sm:text-sm rounded-xl bg-paper-card dark:bg-night-subtle border border-paper-border dark:border-night-border text-ink dark:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#286855] dark:focus-visible:outline-[#F6C66A]"
                />
              </div>

              {/* Promo Image */}
              <div>
                <p id={createId + '-image-label'} className="block text-xs font-bold mb-1">Banner Image *</p>
                <div className="flex items-center gap-3">
                  {newImagePath ? (
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-night-subtle border border-brass/40 shrink-0">
                      <img
                        src={getPromotionImageUrl(newImagePath) || ''}
                        alt="Promo preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : null}

                  <label className="min-h-11 px-3.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 bg-paper-card hover:bg-paper-subtle dark:bg-night-subtle dark:hover:bg-night-border text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs">
                    <Upload className="w-3.5 h-3.5 text-brass" />
                    <span>{isUploadingImage ? 'Uploading...' : 'Choose Image'}</span>
                    <input
                      type="file"
                      aria-labelledby={createId + '-image-label'}
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageFileChange}
                      disabled={isUploadingImage || isSubmitting}
                      className="sr-only"
                    />
                  </label>
                  {newImagePath && (
                    <button
                      type="button"
                      onClick={() => setNewImagePath(null)}
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="min-h-[42px] px-4 rounded-xl border border-paper-border dark:border-night-border text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingImage || !newTitle.trim() || !newImagePath}
                  className="min-h-[42px] px-5 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer transition-all shadow-xs disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmitting ? 'Creating...' : 'Create Promotion'}</span>
                </button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </div>
  );
};
