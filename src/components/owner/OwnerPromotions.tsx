import React, { useState, useEffect, useRef } from 'react';
import { OwnerPromotion, OwnerMenuItem, PromotionFormData } from '../../types/owner';
import {
  fetchOwnerPromotions,
  createPromotion,
  updatePromotion,
  deletePromotion,
  togglePromotionActive,
  updatePromotionsOrder,
  uploadPromotionImage,
} from '../../lib/ownerApi';
import { getPromotionImageUrl, getPosterUrl } from '../../lib/supabase';
import {
  Tag,
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  X,
  Upload,
  Eye,
  AlertTriangle,
  Utensils,
  ImageIcon,
} from 'lucide-react';

interface OwnerPromotionsProps {
  restaurantId: string;
  menuItems: OwnerMenuItem[];
}

export const OwnerPromotions: React.FC<OwnerPromotionsProps> = ({
  restaurantId,
  menuItems,
}) => {
  const [promotions, setPromotions] = useState<OwnerPromotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Editor Modal State
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<OwnerPromotion | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [menuItemId, setMenuItemId] = useState<string>('');
  const [isActive, setIsActive] = useState(true);
  const [imagePath, setImagePath] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete Confirmation State
  const [deleteTarget, setDeleteTarget] = useState<OwnerPromotion | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadPromotions = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await fetchOwnerPromotions(restaurantId);
      if (error) {
        setErrorMsg(error);
      } else {
        setPromotions(data);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load promotions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPromotions();
  }, [restaurantId]);

  const openCreateModal = () => {
    setEditingPromo(null);
    setTitle('');
    setSubtitle('');
    setMenuItemId('');
    setIsActive(true);
    setImagePath('');
    setSelectedFile(null);
    setImagePreviewUrl(null);
    setEditorError(null);
    setIsEditorOpen(true);
  };

  const openEditModal = (promo: OwnerPromotion) => {
    setEditingPromo(promo);
    setTitle(promo.title);
    setSubtitle(promo.subtitle || '');
    setMenuItemId(promo.menu_item_id ? String(promo.menu_item_id) : '');
    setIsActive(promo.is_active);
    setImagePath(promo.image_path || '');
    setSelectedFile(null);
    setImagePreviewUrl(promo.image_path ? getPromotionImageUrl(promo.image_path) : null);
    setEditorError(null);
    setIsEditorOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setEditorError('Banner image exceeds 5 MB limit.');
      return;
    }

    setSelectedFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    setEditorError(null);
  };

  const handleSavePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setEditorError('Promotion title is required.');
      return;
    }

    setIsSaving(true);
    setEditorError(null);

    try {
      let finalImagePath = imagePath;

      // Upload image file if selected
      if (selectedFile) {
        const uploadRes = await uploadPromotionImage(restaurantId, selectedFile);
        if (uploadRes.error || !uploadRes.imagePath) {
          setIsSaving(false);
          setEditorError(`Failed to upload promotion banner: ${uploadRes.error || 'Upload error'}`);
          return;
        }
        finalImagePath = uploadRes.imagePath;
      }

      if (editingPromo) {
        // Update existing promotion
        const { data, error } = await updatePromotion(editingPromo.id, restaurantId, {
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          menu_item_id: menuItemId || null,
          is_active: isActive,
          image_path: finalImagePath || null,
        });

        if (error || !data) {
          setIsSaving(false);
          setEditorError(`Failed to update promotion: ${error || 'Unknown error'}`);
          return;
        }

        setPromotions((prev) => prev.map((p) => (p.id === data.id ? data : p)));
        setActionNotice(`Promotion "${data.title}" updated.`);
      } else {
        // Create new promotion
        const nextOrder = promotions.length + 1;
        const { data, error } = await createPromotion(
          restaurantId,
          {
            title: title.trim(),
            subtitle: subtitle.trim() || undefined,
            menu_item_id: menuItemId || null,
            is_active: isActive,
            image_path: finalImagePath || null,
          },
          nextOrder
        );

        if (error || !data) {
          setIsSaving(false);
          setEditorError(`Failed to create promotion: ${error || 'Unknown error'}`);
          return;
        }

        setPromotions((prev) => [...prev, data]);
        setActionNotice(`Promotion "${data.title}" created.`);
      }

      setIsEditorOpen(false);
      setTimeout(() => setActionNotice(null), 4000);
    } catch (err: any) {
      setEditorError(err?.message || 'Failed to save promotion.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (promo: OwnerPromotion) => {
    const nextState = !promo.is_active;
    // Optimistic update
    setPromotions((prev) =>
      prev.map((p) => (p.id === promo.id ? { ...p, is_active: nextState } : p))
    );

    const { error } = await togglePromotionActive(promo.id, restaurantId, nextState);
    if (error) {
      // Revert on error
      setPromotions((prev) =>
        prev.map((p) => (p.id === promo.id ? { ...p, is_active: !nextState } : p))
      );
      setErrorMsg(`Failed to toggle status: ${error}`);
    } else {
      setActionNotice(
        `Promotion "${promo.title}" is now ${nextState ? 'Active' : 'Deactivated'}.`
      );
      setTimeout(() => setActionNotice(null), 3000);
    }
  };

  const handleMoveOrder = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= promotions.length) return;

    const nextList = [...promotions];
    const temp = nextList[index];
    nextList[index] = nextList[targetIndex];
    nextList[targetIndex] = temp;

    // Recalculate sequential sort_order 1..N
    const reordered = nextList.map((p, idx) => ({ ...p, sort_order: idx + 1 }));
    setPromotions(reordered);

    const payload = reordered.map((p) => ({ id: p.id, sort_order: p.sort_order }));
    const { error } = await updatePromotionsOrder(restaurantId, payload);
    if (error) {
      setErrorMsg(`Failed to reorder promotions: ${error}`);
      loadPromotions();
    }
  };

  const handleDeletePromotion = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    try {
      const { error } = await deletePromotion(deleteTarget.id, restaurantId);
      if (error) {
        setErrorMsg(`Failed to delete promotion: ${error}`);
      } else {
        setPromotions((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        setActionNotice(`Promotion "${deleteTarget.title}" removed.`);
        setTimeout(() => setActionNotice(null), 3000);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete promotion.');
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  // Find linked dish for preview
  const getLinkedDish = (dishId: string | number | null | undefined) => {
    if (!dishId) return null;
    return menuItems.find((item) => String(item.id) === String(dishId)) || null;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl p-5 sm:p-6 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-[#283618] text-[#FAF8F5] dark:bg-[#C5A059] dark:text-[#131714]">
                <Tag className="w-4 h-4" />
              </span>
              <h2 className="text-xl font-black text-[#1C2520] dark:text-[#F5F2EB] font-heading tracking-tight">
                Promotions & Campaigns
              </h2>
            </div>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 max-w-xl leading-relaxed">
              Create seasonal offers, culinary spotlights, or tasting specials. Link directly to dishes from your menu for seamless ordering.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="py-2.5 px-4 rounded-2xl bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#d6b168] text-[#FAF8F5] dark:text-[#131714] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 shadow-xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create Promotion</span>
          </button>
        </div>
      </div>

      {/* Notices */}
      {actionNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2.5 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-[#C8372D]/10 border border-[#C8372D]/30 text-[#C8372D] text-xs font-semibold flex items-start gap-2.5 shadow-2xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
        </div>
      )}

      {/* Promotions List */}
      {loading ? (
        <div className="py-16 text-center text-xs text-[#636D64] dark:text-[#9BA69C] flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-[#C5A059]" />
          <span>Loading promotions...</span>
        </div>
      ) : promotions.length === 0 ? (
        <div className="text-center py-16 px-4 bg-[#FFFFFF] dark:bg-[#1A201B] rounded-3xl border border-[#E6E2D8] dark:border-[#2F3B32] shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#F3EFEA] dark:bg-[#242D26] border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059] mx-auto mb-3 shadow-sm">
            <Sparkles className="w-7 h-7" />
          </div>
          <h3 className="text-base font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
            No promotions configured yet
          </h3>
          <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 max-w-sm mx-auto leading-relaxed">
            Boost customer engagement by creating your first featured offer or dish spotlight.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 px-4 py-2 bg-[#283618] dark:bg-[#C5A059] text-[#FAF8F5] dark:text-[#131714] text-xs font-bold rounded-xl cursor-pointer active:scale-95 transition-all shadow-xs inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Promotion</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {promotions.map((promo, idx) => {
            const linkedDish = getLinkedDish(promo.menu_item_id);
            const isDishInactiveOrArchived =
              linkedDish && (linkedDish.is_available === false || linkedDish.is_archived === true);
            const promoImg = promo.image_path ? getPromotionImageUrl(promo.image_path) : null;

            return (
              <div
                key={promo.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                  promo.is_active
                    ? 'bg-[#FFFFFF] dark:bg-[#1A201B] border-[#E6E2D8] dark:border-[#2F3B32] shadow-xs'
                    : 'bg-[#F3EFEA]/60 dark:bg-[#182019]/60 border-[#E6E2D8]/60 dark:border-[#2F3B32]/60 opacity-80'
                }`}
              >
                {/* Left: Image Thumbnail + Details */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {/* Thumbnail */}
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#182019] border border-[#C5A059]/40 shrink-0 flex items-center justify-center shadow-xs">
                    {promoImg ? (
                      <img
                        src={promoImg}
                        alt={promo.title}
                        className="w-full h-full object-cover"
                      />
                    ) : linkedDish?.poster_path ? (
                      <img
                        src={getPosterUrl(linkedDish.poster_path) || ''}
                        alt={promo.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Tag className="w-6 h-6 text-[#C5A059]/60" />
                    )}
                  </div>

                  {/* Texts */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-[#636D64] dark:text-[#9BA69C] bg-[#F3EFEA] dark:bg-[#242D26] px-2 py-0.5 rounded-md border border-[#E6E2D8] dark:border-[#2F3B32]">
                        #{idx + 1}
                      </span>
                      <h4 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading truncate">
                        {promo.title}
                      </h4>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          promo.is_active
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700'
                        }`}
                      >
                        {promo.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    {promo.subtitle && (
                      <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 line-clamp-1">
                        {promo.subtitle}
                      </p>
                    )}

                    {/* Linked Dish Info */}
                    {linkedDish ? (
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#283618] dark:text-[#EADCB9] bg-[#F3EFEA] dark:bg-[#242D26] px-2 py-0.5 rounded-md border border-[#C5A059]/40">
                          <Utensils className="w-3 h-3 text-[#C5A059]" />
                          <span>Linked Dish: {linkedDish.name}</span>
                        </span>

                        {isDishInactiveOrArchived && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-300 dark:border-amber-800">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Dish archived/unavailable (hidden from public promotion CTA)</span>
                          </span>
                        )}
                      </div>
                    ) : promo.menu_item_id ? (
                      <div className="mt-1.5 text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1 font-medium">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Referenced dish is not found in this restaurant</span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  {/* Reorder Buttons */}
                  <div className="flex items-center gap-1 bg-[#F3EFEA] dark:bg-[#242D26] p-1 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32]">
                    <button
                      type="button"
                      onClick={() => handleMoveOrder(idx, 'up')}
                      disabled={idx === 0}
                      className="p-1 rounded-lg text-[#636D64] dark:text-[#9BA69C] hover:text-[#1C2520] dark:hover:text-[#FAF8F5] disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                      aria-label="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveOrder(idx, 'down')}
                      disabled={idx === promotions.length - 1}
                      className="p-1 rounded-lg text-[#636D64] dark:text-[#9BA69C] hover:text-[#1C2520] dark:hover:text-[#FAF8F5] disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                      aria-label="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Active Toggle */}
                  <button
                    type="button"
                    onClick={() => handleToggleActive(promo)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      promo.is_active
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    {promo.is_active ? 'Active' : 'Draft'}
                  </button>

                  {/* Edit */}
                  <button
                    type="button"
                    onClick={() => openEditModal(promo)}
                    className="p-2 rounded-xl bg-[#F3EFEA] hover:bg-[#E6E2D8] dark:bg-[#242D26] dark:hover:bg-[#2F3B32] text-[#1C2520] dark:text-[#FAF8F5] cursor-pointer transition-colors"
                    title="Edit Promotion"
                    aria-label="Edit Promotion"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Remove */}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(promo)}
                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 cursor-pointer transition-colors"
                    title="Delete Promotion"
                    aria-label="Delete Promotion"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-[#131714]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="animate-scale-up bg-[#FFFFFF] dark:bg-[#1A201B] text-[#1C2520] dark:text-[#F5F2EB] w-full max-w-lg rounded-3xl border border-[#E6E2D8] dark:border-[#2F3B32] shadow-2xl overflow-hidden my-6 max-h-[92vh] flex flex-col transition-colors">
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#C5A059]" />
                <h3 className="text-base font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
                  {editingPromo ? 'Edit Promotion' : 'Create New Promotion'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#636D64] hover:bg-[#F3EFEA] dark:text-[#9BA69C] dark:hover:bg-[#242D26] cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSavePromotion} className="overflow-y-auto flex-1 p-5 space-y-4">
              {editorError && (
                <div className="p-3.5 rounded-xl bg-[#C8372D]/10 border border-[#C8372D]/30 text-[#C8372D] text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editorError}</span>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1">
                  Promotion Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekend Chef Tasting"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F3EFEA]/40 dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] focus:outline-none focus:border-[#C5A059]"
                />
              </div>

              {/* Subtitle */}
              <div>
                <label className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1">
                  Subtitle / Offer Details (Optional)
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Enjoy complimentary botanical spritz with your main"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F3EFEA]/40 dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] focus:outline-none focus:border-[#C5A059]"
                />
              </div>

              {/* Linked Dish Selector (Restricted to same restaurant) */}
              <div>
                <label className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1">
                  Linked Menu Dish (Optional)
                </label>
                <select
                  value={menuItemId}
                  onChange={(e) => setMenuItemId(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F3EFEA]/40 dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] focus:outline-none focus:border-[#C5A059] cursor-pointer"
                >
                  <option value="">None (General Promotion)</option>
                  {menuItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} {item.is_archived ? '(Archived)' : !item.is_available ? '(Unavailable)' : ''}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] mt-1">
                  Only dishes from this restaurant can be linked. If a linked dish is archived or marked unavailable, the promotion CTA will be safely hidden.
                </p>
              </div>

              {/* Banner Image */}
              <div>
                <label className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1">
                  Banner Image (Optional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#182019] border border-[#C5A059]/40 shrink-0 flex items-center justify-center">
                    {imagePreviewUrl ? (
                      <img
                        src={imagePreviewUrl}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-[#C5A059]/60" />
                    )}
                  </div>

                  <div className="space-y-1.5 flex-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F3EFEA] hover:bg-[#E6E2D8] dark:bg-[#242D26] dark:hover:bg-[#2F3B32] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#C5A059]" />
                      <span>{imagePreviewUrl ? 'Change Banner' : 'Upload Banner'}</span>
                    </button>
                    {imagePreviewUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setImagePath('');
                          setImagePreviewUrl(null);
                        }}
                        className="text-[11px] text-red-600 hover:underline cursor-pointer block"
                      >
                        Remove banner
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Active Toggle */}
              <div className="pt-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded text-[#283618] dark:text-[#C5A059] focus:ring-[#C5A059]"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#1C2520] dark:text-[#F5F2EB]">
                      Activate Promotion
                    </span>
                    <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C]">
                      When active, this promotion is rendered on the public customer menu.
                    </p>
                  </div>
                </label>
              </div>

              {/* Submit Button */}
              <div className="pt-3 border-t border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#636D64] dark:text-[#9BA69C] hover:bg-[#F3EFEA] dark:hover:bg-[#242D26] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#d6b168] text-[#FAF8F5] dark:text-[#131714] text-xs font-bold flex items-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50 shadow-xs"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingPromo ? 'Save Changes' : 'Create Promotion'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#131714]/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="animate-scale-up bg-[#FFFFFF] dark:bg-[#1A201B] text-[#1C2520] dark:text-[#F5F2EB] w-full max-w-sm rounded-3xl border border-[#E6E2D8] dark:border-[#2F3B32] p-6 shadow-2xl space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>

            <div className="text-center">
              <h3 className="text-base font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
                Delete Promotion?
              </h3>
              <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1.5 leading-relaxed">
                Are you sure you want to delete &ldquo;{deleteTarget.title}&rdquo;? This cannot be undone.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] text-xs font-semibold text-[#636D64] dark:text-[#9BA69C] hover:bg-[#F3EFEA] dark:hover:bg-[#242D26] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeletePromotion}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-[#C8372D] hover:bg-[#B22E25] text-white text-xs font-bold cursor-pointer transition-all shadow-xs flex items-center justify-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
