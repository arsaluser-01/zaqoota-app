import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase, getPosterUrl } from '../../lib/supabase';
import {
  OwnerRestaurant,
  RestaurantMembership,
  OwnerCategory,
  OwnerMenuItem,
  DishFormData,
} from '../../types/owner';
import {
  fetchOwnerMemberships,
  fetchOwnerCategories,
  fetchOwnerMenuItems,
  createCategory,
  updateCategory,
  deleteCategory,
  toggleDishAvailability,
  createMenuItem,
  updateMenuItem,
  updateRestaurantPublication,
  uploadDishPhoto,
  updateDishPosterPath,
} from '../../lib/ownerApi';
import { OwnerHeader } from './OwnerHeader';
import { DishModal } from './DishModal';
import { CategoryModal } from './CategoryModal';
import { DeleteCategoryModal } from './DeleteCategoryModal';
import { OwnerOnboarding } from './OwnerOnboarding';
import { CreateRestaurantModal } from './CreateRestaurantModal';
import { PublishStatusModal } from './PublishStatusModal';
import {
  Plus,
  Box,
  Eye,
  EyeOff,
  Edit2,
  Trash2,
  Layers,
  RefreshCw,
  AlertCircle,
  Clock,
  Globe,
  Copy,
  Check,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Camera,
} from 'lucide-react';

interface OwnerDashboardProps {
  onLogout: () => void;
}

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({ onLogout }) => {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [memberships, setMemberships] = useState<
    { membership: RestaurantMembership; restaurant: OwnerRestaurant }[]
  >([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>('');
  const [categories, setCategories] = useState<OwnerCategory[]>([]);
  const [menuItems, setMenuItems] = useState<OwnerMenuItem[]>([]);
  const [brokenPosterIds, setBrokenPosterIds] = useState<Set<string | number>>(new Set());

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Dish Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<OwnerMenuItem | null>(null);
  const [defaultDishCategoryId, setDefaultDishCategoryId] = useState<string | number | null>(null);
  const [togglingId, setTogglingId] = useState<string | number | null>(null);

  // Category Modal States
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<OwnerCategory | null>(null);

  // Delete Category Modal States
  const [isDeleteCategoryModalOpen, setIsDeleteCategoryModalOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<OwnerCategory | null>(null);

  // Additional Restaurant Modal
  const [isCreateRestaurantOpen, setIsCreateRestaurantOpen] = useState(false);

  // Publication Modal States
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [targetPublishStatus, setTargetPublishStatus] = useState<boolean>(true);
  const [copiedLink, setCopiedLink] = useState(false);

  // Load User & Memberships on mount
  const loadUserData = useCallback(async () => {
    setLoadingInitial(true);
    setErrorMsg(null);

    if (!supabase) {
      setErrorMsg('Supabase credentials are not configured.');
      setLoadingInitial(false);
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        onLogout();
        return;
      }

      setUserEmail(user.email || null);

      const { data: memberData, error: memberErr } = await fetchOwnerMemberships();
      if (memberErr) {
        setErrorMsg(memberErr);
      } else {
        setMemberships(memberData);
        if (memberData.length > 0) {
          setSelectedRestaurantId((prev) =>
            prev && memberData.some((m) => m.restaurant.id === prev)
              ? prev
              : memberData[0].restaurant.id
          );
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error loading owner account.');
    } finally {
      setLoadingInitial(false);
    }
  }, [onLogout]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  // Load Categories & Items when selected restaurant changes
  const loadRestaurantMenu = useCallback(async (restaurantId: string) => {
    if (!restaurantId) return;
    setLoadingMenu(true);
    setErrorMsg(null);

    const [catRes, itemsRes] = await Promise.all([
      fetchOwnerCategories(restaurantId),
      fetchOwnerMenuItems(restaurantId),
    ]);

    if (catRes.error) {
      setErrorMsg(catRes.error);
    } else {
      setCategories(catRes.data);
    }

    if (itemsRes.error) {
      setErrorMsg((prev) => (prev ? `${prev} • ${itemsRes.error}` : itemsRes.error));
    } else {
      setMenuItems(itemsRes.data);
    }

    setLoadingMenu(false);
  }, []);

  useEffect(() => {
    if (selectedRestaurantId) {
      loadRestaurantMenu(selectedRestaurantId);
    }
  }, [selectedRestaurantId, loadRestaurantMenu]);

  // Active restaurant helper
  const activeRestaurant = useMemo(() => {
    return memberships.find((m) => m.restaurant.id === selectedRestaurantId)?.restaurant;
  }, [memberships, selectedRestaurantId]);

  // Group items by category
  const categorizedItems = useMemo(() => {
    return categories.map((cat) => ({
      category: cat,
      items: menuItems.filter((i) => String(i.category_id) === String(cat.id)),
    }));
  }, [categories, menuItems]);

  // Publication readiness helpers
  const availableDishesCount = useMemo(() => {
    return menuItems.filter((i) => Boolean(i.is_available)).length;
  }, [menuItems]);

  const canPublish = categories.length > 0 && availableDishesCount > 0;
  const isRestaurantPublished = Boolean(activeRestaurant?.is_published);

  // Toggle restaurant publication (Publish or Unpublish)
  const handleConfirmTogglePublish = async (): Promise<{ success: boolean; error?: string }> => {
    if (!activeRestaurant) {
      return { success: false, error: 'No restaurant selected.' };
    }

    const { error } = await updateRestaurantPublication(
      activeRestaurant.id,
      targetPublishStatus
    );

    if (error) {
      return { success: false, error };
    }

    // Update restaurant publication status in memberships state
    setMemberships((prev) =>
      prev.map((m) =>
        m.restaurant.id === activeRestaurant.id
          ? {
              ...m,
              restaurant: {
                ...m.restaurant,
                is_published: targetPublishStatus,
              },
            }
          : m
      )
    );

    if (targetPublishStatus) {
      setActionNotice(
        `"${activeRestaurant.name}" is now PUBLISHED and live for customers at /m/${activeRestaurant.public_code}`
      );
    } else {
      setActionNotice(
        `"${activeRestaurant.name}" has been UNPUBLISHED and saved as a Draft.`
      );
    }
    setTimeout(() => setActionNotice(null), 5000);

    return { success: true };
  };

  // Copy customer menu URL using restaurant public_code
  const handleCopyCustomerUrl = () => {
    if (!activeRestaurant?.public_code) return;
    const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/m/${encodeURIComponent(activeRestaurant.public_code)}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  // Toggle availability action
  const handleToggleAvailability = async (item: OwnerMenuItem) => {
    setTogglingId(item.id);
    const newStatus = !item.is_available;

    const { error } = await toggleDishAvailability(
      item.id,
      newStatus,
      selectedRestaurantId
    );

    setTogglingId(null);

    if (error) {
      setErrorMsg(`Could not update availability: ${error}`);
    } else {
      setMenuItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, is_available: newStatus } : i))
      );
      setActionNotice(
        `"${item.name}" is now ${newStatus ? 'visible' : 'hidden'} on the table menu.`
      );
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  // Save Category (Create or Rename)
  const handleSaveCategory = async (name: string): Promise<{ success: boolean; error?: string }> => {
    if (!selectedRestaurantId) return { success: false, error: 'No restaurant selected.' };

    if (editingCategory) {
      const { data, error } = await updateCategory(editingCategory.id, selectedRestaurantId, name);
      if (error) return { success: false, error };
      if (data) {
        setCategories((prev) => prev.map((c) => (c.id === data.id ? data : c)));
        setActionNotice(`Category renamed to "${data.name}".`);
        setTimeout(() => setActionNotice(null), 4000);
        return { success: true };
      }
    } else {
      const nextSortOrder = categories.length > 0
        ? Math.max(...categories.map((c) => c.sort_order || 0)) + 1
        : 1;

      const { data, error } = await createCategory(selectedRestaurantId, name, nextSortOrder);
      if (error) return { success: false, error };
      if (data) {
        setCategories((prev) => [...prev, data]);
        setActionNotice(`Category "${data.name}" created! You can now add dishes to this section.`);
        setTimeout(() => setActionNotice(null), 4000);
        return { success: true };
      }
    }

    return { success: false, error: 'Unexpected response from database.' };
  };

  // Delete Category
  const handleConfirmDeleteCategory = async (): Promise<{ success: boolean; error?: string }> => {
    if (!deletingCategory || !selectedRestaurantId) {
      return { success: false, error: 'No category selected.' };
    }

    const { error } = await deleteCategory(deletingCategory.id, selectedRestaurantId);
    if (error) {
      return { success: false, error: `Could not delete category: ${error}` };
    }

    const deletedId = deletingCategory.id;
    setCategories((prev) => prev.filter((c) => c.id !== deletedId));
    setMenuItems((prev) => prev.filter((i) => i.category_id !== deletedId));
    setActionNotice(`Category "${deletingCategory.name}" removed.`);
    setTimeout(() => setActionNotice(null), 4000);
    return { success: true };
  };

  // Save dish (Create or Update with Photo Upload support)
  const handleSaveDish = async (
    formData: DishFormData,
    photoFile: File | null
  ): Promise<{
    success: boolean;
    error?: string;
    createdItem?: OwnerMenuItem;
    photoUploadError?: string;
  }> => {
    if (!selectedRestaurantId) return { success: false, error: 'No restaurant selected.' };

    if (editingItem) {
      let newPosterPath: string | null | undefined = undefined;

      // If a replacement photo was selected, upload first before updating dish details
      // Safety: Avoid replacing or deleting the old photo reference until the new upload succeeds
      if (photoFile) {
        const { posterPath, error: uploadErr } = await uploadDishPhoto(
          selectedRestaurantId,
          editingItem.id,
          photoFile
        );

        if (uploadErr || !posterPath) {
          return {
            success: false,
            error: `Photo upload failed: ${uploadErr || 'Unable to upload photo to storage.'}. Dish details were not modified.`,
          };
        }
        newPosterPath = posterPath;
      }

      const { data, error } = await updateMenuItem(
        editingItem.id,
        selectedRestaurantId,
        formData,
        newPosterPath
      );
      if (error) return { success: false, error };
      if (data) {
        setMenuItems((prev) => prev.map((i) => (i.id === data.id ? data : i)));
        setActionNotice(
          newPosterPath
            ? `Updated "${data.name}" and uploaded new cover photo!`
            : `Updated "${data.name}".`
        );
        setTimeout(() => setActionNotice(null), 4000);
        return { success: true };
      }
    } else {
      // Step 1: Create the dish record first to obtain item_id
      const nextSortOrder =
        menuItems.length > 0
          ? Math.max(...menuItems.map((i) => i.sort_order || 0)) + 1
          : 1;

      const { data: createdItem, error: createErr } = await createMenuItem(
        selectedRestaurantId,
        formData,
        nextSortOrder
      );
      if (createErr || !createdItem) {
        return { success: false, error: createErr || 'Failed to create menu item.' };
      }

      // Add dish to local state immediately so it is saved regardless of photo outcome
      setMenuItems((prev) => [...prev, createdItem]);

      // Step 2: If a photo file was selected, upload it to the posters bucket
      if (photoFile) {
        const { posterPath, error: uploadErr } = await uploadDishPhoto(
          selectedRestaurantId,
          createdItem.id,
          photoFile
        );

        if (uploadErr || !posterPath) {
          // Requirement 10: If upload fails after dish creation, keep the dish and explain that photo wasn't uploaded. Allow retrying.
          setActionNotice(
            `Dish "${createdItem.name}" was created, but its photo could not be uploaded.`
          );
          setTimeout(() => setActionNotice(null), 6000);
          return {
            success: true,
            createdItem,
            photoUploadError: uploadErr || 'Failed to upload photo to posters bucket.',
          };
        }

        // Step 3: Link relative storage path to menu_items.poster_path
        const { error: patchErr } = await updateDishPosterPath(
          createdItem.id,
          selectedRestaurantId,
          posterPath
        );

        if (patchErr) {
          return {
            success: true,
            createdItem,
            photoUploadError: `Photo uploaded, but updating dish reference failed: ${patchErr}`,
          };
        }

        const itemWithPhoto: OwnerMenuItem = {
          ...createdItem,
          poster_path: posterPath,
        };

        setMenuItems((prev) =>
          prev.map((i) => (i.id === createdItem.id ? itemWithPhoto : i))
        );
        setActionNotice(`Created "${createdItem.name}" with cover photo!`);
        setTimeout(() => setActionNotice(null), 4000);
        return { success: true, createdItem: itemWithPhoto };
      }

      setActionNotice(`Created dish "${createdItem.name}".`);
      setTimeout(() => setActionNotice(null), 4000);
      return { success: true, createdItem };
    }

    return { success: false, error: 'Unexpected response from database.' };
  };

  // Callback when photo is successfully uploaded after retry
  const handlePhotoUploadedAfterRetry = (itemId: string | number, posterPath: string) => {
    setMenuItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, poster_path: posterPath } : i))
    );
    setActionNotice('Photo uploaded and linked to dish successfully!');
    setTimeout(() => setActionNotice(null), 4000);
  };

  // Called after a new restaurant is successfully created via public.create_restaurant RPC
  const handleRestaurantCreated = async (newRestaurantId: string) => {
    const { data: memberData, error: memberErr } = await fetchOwnerMemberships();
    if (memberErr) {
      setErrorMsg(memberErr);
    } else {
      setMemberships(memberData);
      setSelectedRestaurantId(newRestaurantId);
      setActionNotice('Restaurant created successfully! You can now organize your categories and dishes.');
      setTimeout(() => setActionNotice(null), 5000);
    }
  };

  // 1. Initial Account Loading State
  if (loadingInitial) {
    return (
      <div className="min-h-screen bg-[#F6F7F5] flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-3 border-[#C8372D] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-[#1C2526]">Loading owner dashboard...</p>
      </div>
    );
  }

  // 2. Friendly Onboarding State: Authenticated user has no assigned restaurants yet
  if (memberships.length === 0) {
    return (
      <OwnerOnboarding
        userEmail={userEmail}
        onCreated={handleRestaurantCreated}
        onRefresh={loadUserData}
        onLogout={onLogout}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F5] pb-20">
      {/* Dashboard Top Header */}
      <OwnerHeader
        userEmail={userEmail}
        memberships={memberships}
        selectedRestaurantId={selectedRestaurantId}
        onSelectRestaurant={setSelectedRestaurantId}
        onCreateRestaurant={() => setIsCreateRestaurantOpen(true)}
        onLogout={onLogout}
      />

      <main className="max-w-5xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 space-y-4 sm:space-y-6">
        {/* Notice Banners */}
        {actionNotice && (
          <div className="bg-[#1C2526] text-[#FFFFFF] text-xs font-medium px-4 py-3 rounded-2xl shadow-sm flex items-center justify-between gap-3 animate-fade-in">
            <span>{actionNotice}</span>
            <button
              onClick={() => setActionNotice(null)}
              className="text-[#6B7678] hover:text-[#FFFFFF] cursor-pointer p-1 min-h-[32px] min-w-[32px] flex items-center justify-center"
            >
              ✕
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="bg-[#C8372D]/10 border border-[#C8372D]/30 rounded-2xl p-4 flex items-start gap-3 text-xs text-[#C8372D]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Notice</p>
              <p className="mt-0.5">{errorMsg}</p>
            </div>
            <button
              onClick={() => setErrorMsg(null)}
              className="text-[#C8372D] hover:opacity-75 cursor-pointer p-1 min-h-[32px] min-w-[32px] flex items-center justify-center"
            >
              ✕
            </button>
          </div>
        )}

        {/* Prominent Restaurant Publication Status Banner */}
        {activeRestaurant && (
          <div
            className={`border rounded-3xl p-4 sm:p-5 shadow-xs transition-all ${
              isRestaurantPublished
                ? 'bg-gradient-to-r from-emerald-50/90 via-emerald-50/40 to-[#FFFFFF] border-emerald-200'
                : 'bg-gradient-to-r from-amber-50/80 via-amber-50/30 to-[#FFFFFF] border-amber-200'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                {/* Status Badges */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      isRestaurantPublished
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isRestaurantPublished ? 'bg-emerald-600' : 'bg-amber-600'
                      }`}
                    />
                    {isRestaurantPublished ? 'Status: Published (Live)' : 'Status: Draft (Unpublished)'}
                  </span>

                  {isRestaurantPublished && (
                    <span className="text-[11px] font-medium text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      Live at /m/{activeRestaurant.public_code}
                    </span>
                  )}
                </div>

                {/* Status Title & Explanation */}
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#1C2526] font-heading">
                    {isRestaurantPublished
                      ? 'Your Restaurant Menu is Live'
                      : 'Restaurant Menu is in Draft Mode'}
                  </h3>
                  <p className="text-xs text-[#525E60] mt-0.5 max-w-2xl leading-relaxed">
                    {isRestaurantPublished
                      ? 'Diners scanning table QR codes or visiting your public link can view your active categories and available dishes.'
                      : 'Your menu is currently hidden from diners. Once your menu is ready, publish it to make it visible to customers.'}
                  </p>
                </div>

                {/* If Published: Customer Menu URL with Copy and View */}
                {isRestaurantPublished && (
                  <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-[#FFFFFF] border border-emerald-200 rounded-xl px-3 py-2 text-xs font-mono text-[#1C2526] shadow-2xs">
                      <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate max-w-[240px] sm:max-w-md">
                        {`${typeof window !== 'undefined' ? window.location.origin : ''}/m/${activeRestaurant.public_code}`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopyCustomerUrl}
                        className="min-h-[40px] px-3 bg-[#FFFFFF] hover:bg-[#F6F7F5] text-[#1C2526] text-xs font-semibold rounded-xl border border-emerald-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                        title="Copy customer menu URL"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#6B7678]" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>

                      <a
                        href={`/m/${encodeURIComponent(activeRestaurant.public_code)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 bg-emerald-600 hover:bg-emerald-700 text-[#FFFFFF] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                        title="Open live customer menu in new tab"
                      >
                        <span>View Live Menu</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                )}

                {/* If Draft: Readiness Checklist */}
                {!isRestaurantPublished && (
                  <div className="pt-1 flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
                    <span className="text-[#6B7678] font-medium text-[11px]">Publishing prerequisites:</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-[11px] ${
                        categories.length > 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#C8372D]/10 text-[#C8372D] border border-[#C8372D]/20'
                      }`}
                    >
                      {categories.length > 0 ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>{categories.length} {categories.length === 1 ? 'category' : 'categories'} ready</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 text-[#C8372D]" />
                          <span>At least 1 category required</span>
                        </>
                      )}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-[11px] ${
                        availableDishesCount > 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#C8372D]/10 text-[#C8372D] border border-[#C8372D]/20'
                      }`}
                    >
                      {availableDishesCount > 0 ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>{availableDishesCount} {availableDishesCount === 1 ? 'available dish' : 'available dishes'} ready</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 text-[#C8372D]" />
                          <span>At least 1 available dish required</span>
                        </>
                      )}
                    </span>
                  </div>
                )}
              </div>

              {/* Publication Action Buttons */}
              <div className="shrink-0 flex items-stretch sm:items-center gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-amber-200/60 lg:border-transparent">
                {isRestaurantPublished ? (
                  <button
                    onClick={() => {
                      setTargetPublishStatus(false);
                      setIsPublishModalOpen(true);
                    }}
                    className="min-h-[44px] px-4 bg-[#FFFFFF] hover:bg-[#F6F7F5] text-amber-900 border border-amber-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs w-full sm:w-auto"
                    title="Temporarily hide menu from customers"
                  >
                    <span>Unpublish Menu</span>
                  </button>
                ) : (
                  <div className="flex flex-col items-stretch sm:items-end gap-1 w-full sm:w-auto">
                    <button
                      onClick={() => {
                        if (!canPublish) return;
                        setTargetPublishStatus(true);
                        setIsPublishModalOpen(true);
                      }}
                      disabled={!canPublish}
                      className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 text-[#FFFFFF] font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs disabled:opacity-40 disabled:cursor-not-allowed w-full sm:w-auto"
                      title={
                        !canPublish
                          ? 'Requires at least 1 category and 1 available dish'
                          : 'Publish your menu for customers'
                      }
                    >
                      <Globe className="w-4 h-4" />
                      <span>Publish Menu</span>
                    </button>
                    {!canPublish && (
                      <span className="text-[10px] text-[#C8372D] font-medium text-center sm:text-right">
                        Add 1 category & 1 available dish to publish
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Dashboard Title & Actions Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FFFFFF] border border-[#E3E6E3] p-4 sm:p-5 rounded-3xl shadow-xs">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-extrabold text-[#1C2526] font-heading">
                Menu Management
              </h2>
              <span className="text-xs bg-[#F6F7F5] border border-[#E3E6E3] px-2.5 py-0.5 rounded-full font-semibold text-[#6B7678]">
                {categories.length} {categories.length === 1 ? 'category' : 'categories'} • {menuItems.length} dishes
              </span>
            </div>
            <p className="text-xs text-[#6B7678] mt-1">
              Organize categories, add dishes, and toggle visibility. Changes appear immediately on customer menus.
            </p>
          </div>

          {/* Action Buttons: Responsive & at least 44px tap targets */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <button
                onClick={() => loadRestaurantMenu(selectedRestaurantId)}
                disabled={loadingMenu}
                className="min-h-[44px] px-3.5 bg-[#F6F7F5] hover:bg-[#EBECE8] text-[#1C2526] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-[#E3E6E3] cursor-pointer transition-colors"
                title="Refresh menu"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingMenu ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              {/* Always visible Add Category button */}
              <button
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryModalOpen(true);
                }}
                className="min-h-[44px] px-4 bg-[#1C2526] hover:bg-[#1C2526]/90 text-[#FFFFFF] font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4 text-[#C8372D]" />
                <span>Add Category</span>
              </button>
            </div>

            {/* Add Dish button (enabled when at least 1 category exists) */}
            <button
              onClick={() => {
                setEditingItem(null);
                setDefaultDishCategoryId(null);
                setIsModalOpen(true);
              }}
              disabled={categories.length === 0}
              className="min-h-[44px] px-4 bg-[#C8372D] hover:bg-[#B22E25] text-[#FFFFFF] font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs disabled:opacity-40 disabled:cursor-not-allowed w-full sm:w-auto"
              title={categories.length === 0 ? 'Create a category before adding dishes' : 'Add dish'}
            >
              <Plus className="w-4 h-4" />
              <span>Add Dish</span>
            </button>
          </div>
        </div>

        {/* Categories & Dish Sections */}
        {loadingMenu ? (
          <div className="bg-[#FFFFFF] border border-[#E3E6E3] rounded-3xl p-12 text-center shadow-xs">
            <div className="w-8 h-8 border-3 border-[#C8372D] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-semibold text-[#1C2526]">Loading categories & dishes...</p>
          </div>
        ) : categories.length === 0 ? (
          /* Zero categories empty state with prominent Add Category button */
          <div className="bg-[#FFFFFF] border border-[#E3E6E3] rounded-3xl p-6 sm:p-12 text-center shadow-xs space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#C8372D]/10 text-[#C8372D] flex items-center justify-center mx-auto shadow-xs">
              <Layers className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#1C2526] font-heading">
                Create Your First Menu Category
              </h3>
              <p className="text-xs text-[#6B7678] max-w-md mx-auto mt-1 leading-relaxed">
                Before adding dishes, organize your menu into categories (e.g. Starters, Main Courses, Sides, Desserts, Beverages). Once you add a category, the Add Dish button activates immediately.
              </p>
            </div>

            <div className="pt-2">
              <button
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryModalOpen(true);
                }}
                className="min-h-[48px] px-6 bg-[#C8372D] hover:bg-[#B22E25] active:scale-[0.99] text-[#FFFFFF] font-bold text-xs rounded-xl inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Add Your First Category</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-6">
            {categorizedItems.map(({ category, items }) => (
              <section
                key={category.id}
                className="bg-[#FFFFFF] border border-[#E3E6E3] rounded-3xl p-4 sm:p-5 shadow-xs"
              >
                {/* Category Header with Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-[#E3E6E3] gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-[#1C2526] font-heading">
                      {category.name}
                    </h3>
                    <span className="text-[11px] font-semibold text-[#6B7678] bg-[#F6F7F5] border border-[#E3E6E3] px-2 py-0.5 rounded-full">
                      {items.length} {items.length === 1 ? 'dish' : 'dishes'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:flex items-center gap-1.5 w-full sm:w-auto pt-1 sm:pt-0">
                    <button
                      onClick={() => {
                        setEditingItem(null);
                        setDefaultDishCategoryId(category.id);
                        setIsModalOpen(true);
                      }}
                      className="min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-[#C8372D] hover:bg-[#C8372D]/10 bg-[#C8372D]/5 sm:bg-transparent rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      title="Add dish to this category"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Dish</span>
                    </button>

                    <button
                      onClick={() => {
                        setEditingCategory(category);
                        setIsCategoryModalOpen(true);
                      }}
                      className="min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-[#6B7678] hover:bg-[#F6F7F5] hover:text-[#1C2526] bg-[#F6F7F5] sm:bg-transparent rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      title="Rename category"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Rename</span>
                    </button>

                    <button
                      onClick={() => {
                        setDeletingCategory(category);
                        setIsDeleteCategoryModalOpen(true);
                      }}
                      className="min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-[#6B7678] hover:bg-[#C8372D]/10 hover:text-[#C8372D] bg-[#F6F7F5] sm:bg-transparent rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      title="Delete category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className="py-4 text-center bg-[#F6F7F5] rounded-2xl border border-dashed border-[#E3E6E3] p-4">
                    <p className="text-xs text-[#6B7678] mb-2">
                      No dishes in &ldquo;{category.name}&rdquo; yet.
                    </p>
                    <button
                      onClick={() => {
                        setEditingItem(null);
                        setDefaultDishCategoryId(category.id);
                        setIsModalOpen(true);
                      }}
                      className="min-h-[44px] px-4 bg-[#FFFFFF] border border-[#E3E6E3] hover:bg-[#F6F7F5] text-[#1C2526] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#C8372D]" />
                      <span>Add Dish to {category.name}</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E3E6E3]">
                    {items.map((item) => {
                      const currencySymbol = activeRestaurant?.currency || '$';
                      const formattedPrice = `${currencySymbol}${Number(item.price).toFixed(2)}`;
                      const isToggling = togglingId === item.id;

                      return (
                        <div
                          key={item.id}
                          className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          {/* Photo Thumbnail + Dish info */}
                          <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                            {/* Cover Photo Thumbnail */}
                            <div
                              onClick={() => {
                                setEditingItem(item);
                                setDefaultDishCategoryId(item.category_id);
                                setIsModalOpen(true);
                              }}
                              className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-[#F6F7F5] border border-[#E3E6E3] shrink-0 cursor-pointer group hover:border-[#1C2526]/40 transition-colors shadow-xs"
                              title={item.poster_path ? `Edit ${item.name} (Photo attached)` : `Click to add photo for ${item.name}`}
                            >
                              {item.poster_path && !brokenPosterIds.has(item.id) ? (
                                <img
                                  src={getPosterUrl(item.poster_path) || ''}
                                  alt={item.name}
                                  loading="lazy"
                                  onError={() => {
                                    setBrokenPosterIds((prev) => new Set(prev).add(item.id));
                                  }}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center text-[#6B7678] p-1 text-center bg-[#F6F7F5]">
                                  <Camera className="w-5 h-5 text-[#6B7678]/60 group-hover:text-[#C8372D] transition-colors" />
                                  <span className="text-[9px] text-[#6B7678] mt-0.5 font-medium leading-none">
                                    {item.poster_path ? 'Photo' : '+ Photo'}
                                  </span>
                                </div>
                              )}

                              {item.active_model_id && (
                                <div className="absolute bottom-1 right-1 bg-[#1C2526]/85 text-[#FFFFFF] p-0.5 rounded backdrop-blur-xs">
                                  <Box className="w-2.5 h-2.5 text-[#C8372D]" />
                                </div>
                              )}
                            </div>

                            {/* Dish text info */}
                            <div className="flex-1 min-w-0 pr-0 sm:pr-3">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <h4
                                  className={`text-sm font-bold font-heading truncate ${
                                    item.is_available
                                      ? 'text-[#1C2526]'
                                      : 'text-[#6B7678] line-through'
                                  }`}
                                >
                                  {item.name}
                                </h4>

                                {/* Photo Attached Indicator */}
                                {item.poster_path && (
                                  <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold px-1.5 py-0.5 rounded">
                                    Photo
                                  </span>
                                )}

                                {/* 3D Model Status Badge */}
                                {item.active_model_id ? (
                                  <span className="inline-flex items-center gap-1 bg-[#1C2526] text-[#FFFFFF] text-[10px] font-bold px-1.5 py-0.5 rounded">
                                    <Box className="w-2.5 h-2.5 text-[#C8372D]" />
                                    3D
                                  </span>
                                ) : item.model_status ? (
                                  <span className="inline-flex items-center gap-1 bg-[#F6F7F5] border border-[#E3E6E3] text-[#6B7678] text-[10px] font-medium px-1.5 py-0.5 rounded">
                                    <Clock className="w-2.5 h-2.5" />
                                    {item.model_status}
                                  </span>
                                ) : null}
                              </div>

                              {item.description ? (
                                <p className="text-xs text-[#6B7678] line-clamp-2 sm:line-clamp-1 mb-1.5">
                                  {item.description}
                                </p>
                              ) : null}

                              <div className="flex items-center gap-3">
                                <span className="text-xs font-extrabold text-[#1C2526]">
                                  {formattedPrice}
                                </span>

                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                    item.is_available
                                      ? 'bg-[#1C2526]/10 text-[#1C2526]'
                                      : 'bg-[#C8372D]/10 text-[#C8372D]'
                                  }`}
                                >
                                  {item.is_available ? 'Available' : 'Hidden'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons: min 44px tap targets */}
                          <div className="flex items-center gap-2 shrink-0 self-stretch sm:self-center justify-end pt-1 sm:pt-0">
                            {/* Toggle Availability */}
                            <button
                              onClick={() => handleToggleAvailability(item)}
                              disabled={isToggling}
                              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer flex-1 sm:flex-initial ${
                                item.is_available
                                  ? 'bg-[#F6F7F5] border-[#E3E6E3] text-[#1C2526] hover:bg-[#EBECE8]'
                                  : 'bg-[#C8372D] border-[#C8372D] text-[#FFFFFF] hover:bg-[#B22E25]'
                              } disabled:opacity-50`}
                              title={item.is_available ? 'Hide dish from menu' : 'Make dish visible'}
                            >
                              {isToggling ? (
                                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                              ) : item.is_available ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5 text-[#6B7678]" />
                                  <span>Hide</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Show</span>
                                </>
                              )}
                            </button>

                            {/* Edit Details */}
                            <button
                              onClick={() => {
                                setEditingItem(item);
                                setDefaultDishCategoryId(item.category_id);
                                setIsModalOpen(true);
                              }}
                              className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-[#FFFFFF] border border-[#E3E6E3] hover:bg-[#F6F7F5] text-[#1C2526] flex items-center justify-center gap-1.5 transition-colors cursor-pointer flex-1 sm:flex-initial"
                              title="Edit price and details"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-[#6B7678]" />
                              <span>Edit</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Edit / Create Dish Dialog */}
      <DishModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setDefaultDishCategoryId(null);
        }}
        categories={categories}
        initialItem={editingItem}
        defaultCategoryId={defaultDishCategoryId}
        currency={activeRestaurant?.currency || '$'}
        restaurantId={selectedRestaurantId}
        onSave={handleSaveDish}
        onPhotoUploadedAfterRetry={handlePhotoUploadedAfterRetry}
        onDishSaved={async (savedItem) => {
          setMenuItems((prev) => {
            const exists = prev.some((i) => i.id === savedItem.id);
            if (exists) {
              return prev.map((i) => (i.id === savedItem.id ? savedItem : i));
            }
            return [...prev, savedItem];
          });
          setActionNotice(`Saved "${savedItem.name}" successfully!`);
          setTimeout(() => setActionNotice(null), 4000);

          // Authoritative reload from database (Requirement: reload authoritative database state after Save)
          if (selectedRestaurantId) {
            const { data: freshItems } = await fetchOwnerMenuItems(selectedRestaurantId);
            if (freshItems) {
              setMenuItems(freshItems);
            }
          }
        }}
      />

      {/* Category Modal (Create & Rename) */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        initialCategory={editingCategory}
        onSave={handleSaveCategory}
      />

      {/* Delete Category Confirmation Dialog */}
      <DeleteCategoryModal
        isOpen={isDeleteCategoryModalOpen}
        onClose={() => {
          setIsDeleteCategoryModalOpen(false);
          setDeletingCategory(null);
        }}
        category={deletingCategory}
        dishCount={
          deletingCategory
            ? menuItems.filter((i) => String(i.category_id) === String(deletingCategory.id)).length
            : 0
        }
        onConfirmDelete={handleConfirmDeleteCategory}
      />

      {/* Create Additional Restaurant Dialog */}
      <CreateRestaurantModal
        isOpen={isCreateRestaurantOpen}
        onClose={() => setIsCreateRestaurantOpen(false)}
        onCreated={handleRestaurantCreated}
      />

      {/* Publish / Unpublish Confirmation Dialog */}
      <PublishStatusModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        restaurant={activeRestaurant || null}
        targetPublished={targetPublishStatus}
        categoryCount={categories.length}
        availableDishCount={availableDishesCount}
        onConfirm={handleConfirmTogglePublish}
      />
    </div>
  );
};
