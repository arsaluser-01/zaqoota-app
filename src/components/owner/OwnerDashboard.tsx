import { useOwnerMenuSnapshot } from '../../lib/useOwnerMenuSnapshot';
import { resolveOwnerDashboardTab, type OwnerDashboardTab } from '../../lib/ownerDashboardTab';
import { buildPublicMenuUrl } from '../../lib/publicMenuUrl';
import { copyOwnerMenuLink } from './ownerMenuClipboard';
import { resolveOwnerCategoryFilter, type OwnerCategorySelection } from '../../lib/ownerCategoryFilter';
import { OwnerAnalyticsV2 } from './OwnerAnalyticsV2';
import { useOwnerAnalyticsAccess } from '../../lib/ownerAnalyticsAccess';
import { OwnerFeedbackSection } from './OwnerFeedbackSection';
import { OwnerLoyaltySection } from './OwnerLoyaltySection';
import { CURRENCY_CODE, formatPrice } from '../../lib/currency';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
  createCategory,
  updateCategory,
  updateCategoryOrder,
  deleteCategory,
  toggleDishAvailability,
  toggleDishArchived,
  createMenuItem,
  updateMenuItem,
  updateRestaurantPublication,
  uploadDishPhoto,
  updateDishPosterPath,
} from '../../lib/ownerApi';
import { OwnerCategoryPlacements, matchesOwnerDishSearch, matchesOwnerDishStatus, useOwnerCategoryPlacements } from './OwnerCategoryPlacements';
import { OwnerHeader } from './OwnerHeader';
import { DishModal } from './DishModal';
import { CategoryModal } from './CategoryModal';
import { DeleteCategoryModal } from './DeleteCategoryModal';
import { OwnerOnboarding } from './OwnerOnboarding';
import { OwnerLoadError } from './OwnerLoadError';
import { CreateRestaurantModal } from './CreateRestaurantModal';
import { PublishStatusModal } from './PublishStatusModal';
import { OwnerServiceMonitor } from './OwnerServiceMonitor';
import { OwnerOverview } from './OwnerOverview';
import { OwnerQrSection } from './OwnerQrSection';
import { OwnerOrderingSection } from './OwnerOrderingSection';
import OwnerWaterOptions from '../service/OwnerWaterOptions';
import { OwnerMenuImport } from './OwnerMenuImport';
import { StructuredMenuImport } from './StructuredMenuImport';
import { OwnerBrandingSection } from './OwnerBrandingSection';
import { OwnerPromotionsSection } from './OwnerPromotionsSection';
import { OwnerMenuOffers } from './OwnerMenuOffers';
import { OwnerRecommendations } from './OwnerRecommendations';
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
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Link2,
  Activity,
  MessageCircle,
  ScanText,
  Sparkles,
  BarChart3,
  MessageSquare,
  Gift,
  UtensilsCrossed,
  QrCode,
  Palette,
  Tag,
  Archive,
  ArchiveRestore,
  Utensils,
} from 'lucide-react';

const categoryDishAction = 'min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-olive-deep dark:text-brass hover:bg-olive-deep/10 dark:hover:bg-brass/10 bg-paper-subtle dark:bg-night-subtle sm:bg-transparent rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass';

interface OwnerDashboardProps {
  onLogout: () => void;
}

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({ onLogout }) => {
  const [requestedOwnerTab, setActiveOwnerTab] = useState<OwnerDashboardTab>('overview');
  const ownerNavRef = useRef<HTMLElement>(null);
  const [ownerNavCanScrollLeft, setOwnerNavCanScrollLeft] = useState(false);
  const [ownerNavCanScrollRight, setOwnerNavCanScrollRight] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [memberships, setMemberships] = useState<
    { membership: RestaurantMembership; restaurant: OwnerRestaurant }[]
  >([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>('');
  const { categories, menuItems, status: menuStatus, refreshing: refreshingMenu, load: loadRestaurantMenu, setCategories, setMenuItems } = useOwnerMenuSnapshot(selectedRestaurantId);
  const menuReady = menuStatus === 'ready';
  const [isReorderingCategories, setIsReorderingCategories] = useState(false);
  const [brokenPosterIds, setBrokenPosterIds] = useState<Set<string | number>>(new Set());
  const [categorySelection, setCategorySelection] = useState<OwnerCategorySelection | null>(null);
  const selectedCategoryFilter = resolveOwnerCategoryFilter(categorySelection, selectedRestaurantId, categories);
  const [dishStatusFilter, setDishStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [dishSearchQuery, setDishSearchQuery] = useState<string>('');
  const resetDishFilters = useCallback(() => {
    setCategorySelection(null);
    setDishStatusFilter('active');
    setDishSearchQuery('');
  }, []);


  const [loadingInitial, setLoadingInitial] = useState(true);
  // A failed read says nothing about which restaurants exist, so it must never open the create screen.
  const [accountLoadFailed, setAccountLoadFailed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Dish Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [openPlacementCategory, setOpenPlacementCategory] = useState<string>();
  const [topDishPickerRestaurant, setTopDishPickerRestaurant] = useState<string>();
  const topDishCreationRestaurant = useRef<string | null>(null);
  const [recentTopDish, setRecentTopDish] = useState<{ restaurantId: string; id: string }>();
  const [editingItem, setEditingItem] = useState<OwnerMenuItem | null>(null);
  const [defaultDishCategoryId, setDefaultDishCategoryId] = useState<string | number | null>(null);
  const [togglingId, setTogglingId] = useState<string | number | null>(null);
  const [archivingId, setArchivingId] = useState<string | number | null>(null);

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
  const [copyLinkResult, setCopyLinkResult] = useState<{ url: string; copied: boolean }>();
  const shareLinkInput = useRef<HTMLInputElement>(null);

  // Load User & Memberships on mount
  const loadUserData = useCallback(async () => {
    setLoadingInitial(true);
    setErrorMsg(null);
    setAccountLoadFailed(false);

    if (!supabase) {
      setAccountLoadFailed(true);
      setLoadingInitial(false);
      return;
    }

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!user) {
        // Only sign out when the server really refused the session, not when it was unreachable.
        const status = userError?.status ?? 0;
        if (userError && userError.name !== 'AuthSessionMissingError' && (status === 0 || status === 429 || status >= 500)) {
          setAccountLoadFailed(true);
          return;
        }
        onLogout();
        return;
      }

      setUserEmail(user.email || null);

      const { data: memberData, error: memberErr } = await fetchOwnerMemberships();
      if (memberErr) {
        setAccountLoadFailed(true);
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
    } catch {
      setAccountLoadFailed(true);
    } finally {
      setLoadingInitial(false);
    }
  }, [onLogout]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  useEffect(() => {
    topDishCreationRestaurant.current = null;
    setRecentTopDish(undefined);
    setTopDishPickerRestaurant(undefined);
    setOpenPlacementCategory(undefined);
    setIsModalOpen(false);
    setEditingItem(null);
    setDefaultDishCategoryId(null);
    setIsCategoryModalOpen(false);
    setEditingCategory(null);
    setIsDeleteCategoryModalOpen(false);
    setDeletingCategory(null);
    setIsPublishModalOpen(false);
    resetDishFilters();
  }, [selectedRestaurantId, resetDishFilters]);

  // Active restaurant helper
  const activeRestaurant = useMemo(() => {
    return memberships.find((m) => m.restaurant.id === selectedRestaurantId)?.restaurant;
  }, [memberships, selectedRestaurantId]);
  const analyticsAccess=useOwnerAnalyticsAccess(activeRestaurant?.id);
  const canManageOrdering = memberships.some(m => m.restaurant.id === selectedRestaurantId && m.membership.role === 'owner');
  const canImportMenu = memberships.some(m => m.restaurant.id === selectedRestaurantId && m.membership.role === 'owner');
  const canManageRecommendations = memberships.some(m => m.restaurant.id === selectedRestaurantId && m.membership.role === 'owner');
  const placements = useOwnerCategoryPlacements(canManageRecommendations ? selectedRestaurantId : null);
  const activeOwnerTab = resolveOwnerDashboardTab(requestedOwnerTab, {
    canManageOrdering, canImportMenu, canManageRecommendations,
  });
  useEffect(()=>{if(analyticsAccess.level==='none'&&requestedOwnerTab==='analytics')setActiveOwnerTab('overview');},[analyticsAccess.level,requestedOwnerTab]);
  useEffect(() => {
    if (requestedOwnerTab !== activeOwnerTab) setActiveOwnerTab(activeOwnerTab);
  }, [requestedOwnerTab, activeOwnerTab]);

  useEffect(() => {
    if (activeOwnerTab !== 'recommendations') setTopDishPickerRestaurant(undefined);
  }, [activeOwnerTab]);

  const updateOwnerNavScroll = useCallback(() => {
    const element = ownerNavRef.current;
    if (!element) return;
    setOwnerNavCanScrollLeft(element.scrollLeft > 2);
    setOwnerNavCanScrollRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 2);
  }, []);
  useEffect(() => {
    const element = ownerNavRef.current;
    if (!element) return;
    updateOwnerNavScroll();
    const observer = new ResizeObserver(updateOwnerNavScroll);
    observer.observe(element);
    return () => observer.disconnect();
  }, [updateOwnerNavScroll, canManageOrdering, canImportMenu, canManageRecommendations, activeOwnerTab, selectedRestaurantId, memberships.length]);

  // Active dishes vs Archived dishes
  const activeDishes = useMemo(() => {
    return menuItems.filter((i) => !i.is_archived);
  }, [menuItems]);

  const archivedDishes = useMemo(() => {
    return menuItems.filter((i) => Boolean(i.is_archived));
  }, [menuItems]);

  // Group items by category, synchronized with category dropdown, dish search, and archive status filter
  const categorizedItems = useMemo(() => {
    const query = dishSearchQuery.trim().toLowerCase();
    const filteredCategories = categories.filter((cat) => {
      if (selectedCategoryFilter === 'all') return true;
      return String(cat.id) === String(selectedCategoryFilter);
    });

    return filteredCategories
      .map((cat) => {
        const items = menuItems.filter((i) => {
          const matchesCategory = String(i.category_id) === String(cat.id);
          if (!matchesCategory) return false;

          // Status filter: active (default, !is_archived), archived (is_archived), or all
          if (!matchesOwnerDishStatus(i, dishStatusFilter)) return false;

          return matchesOwnerDishSearch(i, query);
        });
        return {
          category: cat,
          items,
          hasPlacedDishes: (placements.links ?? []).some(link => link.category_id === String(cat.id) &&
            menuItems.some(dish => matchesOwnerDishStatus(dish, dishStatusFilter) && String(dish.id) === link.item_id && String(dish.category_id) !== String(cat.id) &&
              matchesOwnerDishSearch(dish, query))),
        };
      })
      .filter((group) => {
        // When searching, show categories with matching dishes
        if (query) return group.items.length > 0 || group.hasPlacedDishes;
        return true;
      });
  }, [categories, menuItems, selectedCategoryFilter, dishSearchQuery, dishStatusFilter, placements.links]);

  // Publication readiness helpers (archived dishes do not count toward available active dishes)
  const availableDishesCount = useMemo(() => {
    return activeDishes.filter((i) => Boolean(i.is_available)).length;
  }, [activeDishes]);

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
  const customerUrl = activeRestaurant?.public_code ? buildPublicMenuUrl(activeRestaurant.public_code) : '';
  const copyLinkState = copyLinkResult?.url === customerUrl ? copyLinkResult : undefined;
  const handleCopyCustomerUrl = async () => {
    if (!customerUrl) return;
    setCopyLinkResult(undefined);
    const copied = await copyOwnerMenuLink(customerUrl, shareLinkInput.current);
    setCopyLinkResult({ url: customerUrl, copied });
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

  // Toggle archived status action (Archive or Restore)
  const handleToggleArchived = async (item: OwnerMenuItem) => {
    setArchivingId(item.id);
    const newArchivedStatus = !item.is_archived;

    const { error } = await toggleDishArchived(
      item.id,
      newArchivedStatus,
      selectedRestaurantId
    );

    setArchivingId(null);

    if (error) {
      setErrorMsg(`Could not update archive status: ${error}`);
    } else {
      setMenuItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, is_archived: newArchivedStatus } : i))
      );
      setActionNotice(
        newArchivedStatus
          ? `"${item.name}" has been archived and hidden from customers.`
          : `"${item.name}" has been restored to your active menu.`
      );
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  // Callback when restaurant branding is updated
  const handleRestaurantUpdated = (updated: OwnerRestaurant) => {
    setMemberships((prev) =>
      prev.map((m) =>
        m.restaurant.id === updated.id
          ? {
              ...m,
              restaurant: {
                ...m.restaurant,
                ...updated,
              },
            }
          : m
      )
    );
    setActionNotice('Restaurant branding updated successfully!');
    setTimeout(() => setActionNotice(null), 4000);
  };

  // Save Category (Create or Rename)
  const handleSaveCategory = async (name: string, nameUr: string): Promise<{ success: boolean; error?: string }> => {
    if (!selectedRestaurantId) return { success: false, error: 'No restaurant selected.' };

    if (editingCategory) {
      const { data, error } = await updateCategory(editingCategory.id, selectedRestaurantId, name, nameUr);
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

      const { data, error } = await createCategory(selectedRestaurantId, name, nextSortOrder, nameUr);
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

  const handleMoveCategory = async (category: OwnerCategory, delta: -1 | 1) => {
    if (!selectedRestaurantId || isReorderingCategories) return;
    const currentIndex = categories.findIndex(item => String(item.id) === String(category.id));
    const targetIndex = currentIndex + delta;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= categories.length) return;
    const next = [...categories];
    [next[currentIndex], next[targetIndex]] = [next[targetIndex], next[currentIndex]];
    setIsReorderingCategories(true);
    try {
      for (const [index, item] of next.entries()) {
        const { error } = await updateCategoryOrder(item.id, selectedRestaurantId, index + 1);
        if (error) {
          const refreshed = await fetchOwnerCategories(selectedRestaurantId);
          if (!refreshed.error) setCategories(refreshed.data);
          setActionNotice(`Could not finish reordering categories: ${error}`);
          return;
        }
      }
      setCategories(next.map((item, index) => ({ ...item, sort_order: index + 1 })));
      setActionNotice(`Moved “${category.name}” ${delta < 0 ? 'up' : 'down'} in the customer menu.`);
    } finally {
      setIsReorderingCategories(false);
    }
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
    setCategorySelection(previous => previous?.restaurantId === selectedRestaurantId && previous.categoryId === String(deletedId) ? null : previous);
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
      // It was created. Without a list to show, offer a retry, never the create form again.
      setErrorMsg('Your restaurant was created, but the list could not be refreshed. Reload the page to see it.');
      if (memberships.length === 0) setAccountLoadFailed(true);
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
      <div className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream flex flex-col items-center justify-center p-4 transition-colors">
        <div className="w-10 h-10 border-3 border-brass border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold tracking-wide">Loading owner dashboard...</p>
      </div>
    );
  }

  if (memberships.length === 0 && accountLoadFailed) {
    return <OwnerLoadError onRetry={loadUserData} onLogout={onLogout} />;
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
    <div className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream pb-20 transition-colors">
      {/* Dashboard Top Header */}
      <OwnerHeader
        userEmail={userEmail}
        memberships={memberships}
        selectedRestaurantId={selectedRestaurantId}
        onSelectRestaurant={setSelectedRestaurantId}
        onCreateRestaurant={() => setIsCreateRestaurantOpen(true)}
        onLogout={onLogout}
      />

      <main className="mx-auto w-full max-w-[100rem] px-3 sm:px-4 xl:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-6">
        {/* Notice Banners */}
        {actionNotice && (
          <div className="bg-olive-deep text-paper-base border border-brass/40 text-xs font-medium px-4 py-3 rounded-2xl shadow-sm flex items-center justify-between gap-3 animate-fade-in">
            <span>{actionNotice}</span>
            <button
              onClick={() => setActionNotice(null)}
              className="text-brass-light hover:text-paper-base cursor-pointer p-1 min-h-[32px] min-w-[32px] flex items-center justify-center"
            >
              ✕
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 flex items-start gap-3 text-xs text-rose-700 dark:text-rose-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Notice</p>
              <p className="mt-0.5">{errorMsg}</p>
            </div>
            <button
              onClick={() => setErrorMsg(null)}
              className="text-rose-700 dark:text-rose-400 hover:opacity-75 cursor-pointer p-1 min-h-[32px] min-w-[32px] flex items-center justify-center"
            >
              ✕
            </button>
          </div>
        )}

        {/* Responsive Owner Layout with Sidebar Navigation */}
        <div className="flex flex-col lg:grid lg:grid-cols-[220px_minmax(0,1fr)] gap-4 xl:gap-6 items-start">
          {/* Responsive Sidebar Navigation */}
          <aside className="w-full lg:sticky lg:top-4 bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border p-3 sm:p-4 rounded-3xl shadow-xs space-y-4">
            <div className="px-2 pt-1 pb-2 border-b border-paper-border/60 dark:border-night-border/60 hidden lg:block">
              <p className="text-ink-muted dark:text-cream-muted uppercase font-bold tracking-wider text-[10px]">
                Active Restaurant
              </p>
              <p className="text-sm font-extrabold text-ink dark:text-cream truncate font-heading mt-0.5">
                {activeRestaurant?.name}
              </p>
              <span
                className={`inline-flex items-center gap-1 mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                  isRestaurantPublished
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {isRestaurantPublished ? '● Published' : '● Draft'}
              </span>
            </div>

            <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1">
            <button type="button" aria-label="Scroll dashboard navigation left" aria-controls="owner-dashboard-tabs"
              aria-disabled={!ownerNavCanScrollLeft} tabIndex={ownerNavCanScrollLeft ? undefined : -1}
              onClick={() => { if (ownerNavCanScrollLeft) ownerNavRef.current?.scrollBy({ left: -220, behavior: 'smooth' }); }} className="flex h-11 w-11 items-center justify-center rounded-lg border border-paper-border bg-white text-olive-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass dark:border-night-border dark:bg-night-panel dark:text-brass-light aria-disabled:opacity-40 lg:hidden"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
            <nav id="owner-dashboard-tabs" ref={ownerNavRef} onScroll={updateOwnerNavScroll} aria-label="Owner dashboard navigation" className="flex min-w-0 overflow-x-auto pb-1 lg:pb-0 lg:grid lg:grid-cols-1 gap-1.5 scrollbar-none">
              <button
                type="button"
                onClick={() => setActiveOwnerTab('overview')}
                aria-current={activeOwnerTab === 'overview' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${
                  activeOwnerTab === 'overview'
                    ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs'
                    : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span>Overview</span>
              </button>

              {canManageOrdering && <button type="button" onClick={() => setActiveOwnerTab('service-monitor')}
                aria-current={activeOwnerTab === 'service-monitor' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${activeOwnerTab === 'service-monitor' ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base' : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'}`}>
                <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Service Monitor</span>
              </button>}

              {analyticsAccess.level!=='none'&&<button
                type="button"
                onClick={() => setActiveOwnerTab('analytics')}
                aria-current={activeOwnerTab === 'analytics' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${activeOwnerTab === 'analytics' ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs' : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'}`}
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span>Analytics</span>
              </button>}

              <button
                type="button"
                onClick={() => setActiveOwnerTab('feedback')}
                aria-current={activeOwnerTab === 'feedback' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${activeOwnerTab === 'feedback' ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs' : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'}`}
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span>Feedback</span>
              </button>
              <button type="button"
                onClick={() => setActiveOwnerTab('loyalty')}
                aria-current={activeOwnerTab === 'loyalty' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${activeOwnerTab === 'loyalty' ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs' : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'}`}
              >
                <Gift className="w-4 h-4 shrink-0" />
                <span>Loyalty</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveOwnerTab('menu')}
                aria-current={activeOwnerTab === 'menu' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${
                  activeOwnerTab === 'menu'
                    ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs'
                    : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'
                }`}
              >
                <UtensilsCrossed className="w-4 h-4 shrink-0" />
                <span>Menu</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveOwnerTab('branding')}
                aria-current={activeOwnerTab === 'branding' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${
                  activeOwnerTab === 'branding'
                    ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs'
                    : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'
                }`}
              >
                <Palette className="w-4 h-4 shrink-0" />
                <span>Branding</span>
              </button>

              {canManageOrdering && (
              <button
                type="button"
                onClick={() => setActiveOwnerTab('offers')}
                aria-current={activeOwnerTab === 'offers' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${
                  activeOwnerTab === 'offers'
                    ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs'
                    : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'
                }`}
              >
                <Tag className="w-4 h-4 shrink-0" />
                <span>Offers</span>
              </button>
              )}

              <button
                type="button"
                onClick={() => setActiveOwnerTab('promotions')}
                aria-current={activeOwnerTab === 'promotions' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${
                  activeOwnerTab === 'promotions'
                    ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs'
                    : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'
                }`}
              >
                <Tag className="w-4 h-4 shrink-0" />
                <span>Promotions</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveOwnerTab('qr')}
                aria-current={activeOwnerTab === 'qr' ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-brass ${
                  activeOwnerTab === 'qr'
                    ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-xs'
                    : 'text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle'
                }`}
              >
                <QrCode className="w-4 h-4 shrink-0" />
                <span>QR Codes</span>
              </button>
              {canManageOrdering && (
                <button type="button" onClick={() => setActiveOwnerTab('ordering')}
                  aria-current={activeOwnerTab === 'ordering' ? 'page' : undefined}
                  className={`flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-brass lg:justify-start ${activeOwnerTab === 'ordering'
                    ? 'bg-olive-deep text-white dark:bg-brass dark:text-night-base'
                    : 'text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle'}`}>
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>WhatsApp ordering</span>
                </button>
              )}
              {canImportMenu && (
                <button type="button" onClick={() => setActiveOwnerTab('import')}
                  aria-current={activeOwnerTab === 'import' ? 'page' : undefined}
                  className={`flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-brass lg:justify-start ${activeOwnerTab === 'import'
                    ? 'bg-olive-deep text-white dark:bg-brass dark:text-night-base'
                    : 'text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle'}`}>
                  <ScanText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>AI Menu Import</span>
                </button>
              )}
              {canManageRecommendations && (
                <button type="button" onClick={() => setActiveOwnerTab('recommendations')}
                  aria-current={activeOwnerTab === 'recommendations' ? 'page' : undefined}
                  className={`flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-brass lg:justify-start ${activeOwnerTab === 'recommendations'
                    ? 'bg-olive-deep text-white dark:bg-brass dark:text-night-base'
                    : 'text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle'}`}>
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Recommendations</span>
                </button>
              )}
            </nav>
            <button type="button" aria-label="Scroll dashboard navigation right" aria-controls="owner-dashboard-tabs"
              aria-disabled={!ownerNavCanScrollRight} tabIndex={ownerNavCanScrollRight ? undefined : -1}
              onClick={() => { if (ownerNavCanScrollRight) ownerNavRef.current?.scrollBy({ left: 220, behavior: 'smooth' }); }} className="flex h-11 w-11 items-center justify-center rounded-lg border border-paper-border bg-white text-olive-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass dark:border-night-border dark:bg-night-panel dark:text-brass-light aria-disabled:opacity-40 lg:hidden"><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
            </div>

            {/* Quick summary stats in sidebar */}
            {menuReady && <div className="hidden lg:block pt-3 border-t border-paper-border/60 dark:border-night-border/60 text-xs text-ink-muted dark:text-cream-muted space-y-1.5 px-2">
              <div className="flex justify-between">
                <span>Categories:</span>
                <span className="font-bold text-ink dark:text-cream">{categories.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Dishes:</span>
                <span className="font-bold text-ink dark:text-cream">{activeDishes.length}</span>
              </div>
              {archivedDishes.length > 0 && (
                <div className="flex justify-between text-amber-700 dark:text-amber-400">
                  <span>Archived:</span>
                  <span className="font-bold">{archivedDishes.length}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>3D Models:</span>
                <span className="font-bold text-olive-deep dark:text-brass">
                  {menuItems.filter((i) => Boolean(i.active_model_id || i.model?.glb_path)).length}
                </span>
              </div>
            </div>}
          </aside>

          {/* Main Content Area */}
          <div className="stagger flex-1 w-full min-w-0 space-y-6">
            {activeRestaurant && !menuReady && (['overview', 'menu', 'import', 'recommendations'].includes(activeOwnerTab)
              || (activeOwnerTab === 'offers' && canManageOrdering)) && (
              <div className="rounded-3xl border border-paper-border bg-white p-6 text-center dark:border-night-border dark:bg-night-panel">
                {menuStatus === 'error' ? <>
                  <p role="alert" className="text-sm">Could not load the menu for this restaurant.</p>
                  <button type="button" onClick={() => void loadRestaurantMenu(selectedRestaurantId)}
                    className="mt-2 min-h-11 rounded-xl border border-current px-4 text-sm font-bold">Try again</button>
                </> : <p role="status" className="text-sm">Loading categories and dishes…</p>}
              </div>
            )}
            {menuReady && activeOwnerTab === 'overview' && activeRestaurant && (
              <OwnerOverview
                restaurant={activeRestaurant}
                categories={categories}
                menuItems={menuItems}
                onNavigateTab={setActiveOwnerTab}
                onOpenPublishModal={() => {
                  setTargetPublishStatus(!isRestaurantPublished);
                  setIsPublishModalOpen(true);
                }}
              />
            )}

            {activeOwnerTab === 'service-monitor' && activeRestaurant && canManageOrdering && (
              <OwnerServiceMonitor key={activeRestaurant.id} restaurantId={activeRestaurant.id} restaurantName={activeRestaurant.name} />
            )}

            {activeOwnerTab === 'analytics' && activeRestaurant && (analyticsAccess.level&&analyticsAccess.level!=='none'?<OwnerAnalyticsV2 key={activeRestaurant.id+':'+analyticsAccess.level} restaurantId={activeRestaurant.id} restaurantName={activeRestaurant.name} level={analyticsAccess.level} onAccessChanged={analyticsAccess.refresh}/>:<section className="p-4" role="status">{analyticsAccess.error?<><p>Analytics access could not be verified.</p><button type="button" onClick={analyticsAccess.refresh} className="underline">Retry access check</button></>:analyticsAccess.level==='none'?'Analytics is not included in this agreement.':'Checking Analytics access…'}</section>)}

            {activeOwnerTab === 'feedback' && activeRestaurant && (
              <OwnerFeedbackSection key={activeRestaurant.id} restaurantId={activeRestaurant.id} />
            )}
            {activeOwnerTab === 'loyalty' && activeRestaurant && (
              <OwnerLoyaltySection key={activeRestaurant.id} restaurant={activeRestaurant} />
            )}

            {activeOwnerTab === 'branding' && activeRestaurant && (
              <OwnerBrandingSection
                restaurant={activeRestaurant}
                onRestaurantUpdated={handleRestaurantUpdated}
              />
            )}

            {activeOwnerTab === 'offers' && activeRestaurant && canManageOrdering && menuReady && (
              <OwnerMenuOffers key={'offers:' + activeRestaurant.id} restaurantId={activeRestaurant.id} publicCode={activeRestaurant.public_code} dishes={menuItems} />
            )}

            {activeOwnerTab === 'promotions' && activeRestaurant && (
              <OwnerPromotionsSection key={'banners:' + activeRestaurant.id} restaurant={activeRestaurant} />
            )}

            {activeOwnerTab === 'qr' && activeRestaurant && (
              <OwnerQrSection restaurant={activeRestaurant} />
            )}

            {activeOwnerTab === 'ordering' && activeRestaurant && canManageOrdering && (
              <>
                <OwnerOrderingSection key={activeRestaurant.id} restaurant={activeRestaurant} />
                {menuReady && <OwnerWaterOptions key={'water:' + activeRestaurant.id} restaurantId={activeRestaurant.id} menuItems={menuItems} />}
              </>
            )}
            {menuReady && activeOwnerTab === 'import' && activeRestaurant && canImportMenu && (
              <div className="space-y-5">
                <OwnerMenuImport key={activeRestaurant.id} restaurantId={activeRestaurant.id} existing={menuItems}
                  categories={categories} onImported={() => void loadRestaurantMenu(activeRestaurant.id)} />
                <StructuredMenuImport key={'structured:' + activeRestaurant.id} restaurantId={activeRestaurant.id} existing={menuItems}
                  onImported={() => void loadRestaurantMenu(activeRestaurant.id)} />
              </div>
            )}
            {menuReady && activeOwnerTab === 'recommendations' && activeRestaurant && canManageRecommendations && (
              <OwnerRecommendations key={activeRestaurant.id} restaurantId={activeRestaurant.id} menu={menuItems} categories={categories}
                startWithTopDishPicker={topDishPickerRestaurant === activeRestaurant.id}
                recentDishId={recentTopDish?.restaurantId === activeRestaurant.id ? recentTopDish.id : undefined}
                onCreateDish={() => {
                  topDishCreationRestaurant.current = activeRestaurant.id;
                  setEditingItem(null);
                  setDefaultDishCategoryId(null);
                  setIsModalOpen(true);
                }} />
            )}
            {menuReady && activeOwnerTab === 'menu' && (
              <div className="space-y-4 sm:space-y-6">
                {/* Prominent Restaurant Publication Status Banner */}
                {activeRestaurant && (
                  <div
            className={`border rounded-3xl p-4 sm:p-5 shadow-xs transition-all ${
              isRestaurantPublished
                ? 'bg-gradient-to-r from-emerald-50/90 via-emerald-50/40 to-paper-card dark:from-emerald-950/40 dark:via-emerald-950/20 dark:to-night-panel border-emerald-200 dark:border-emerald-800/60'
                : 'bg-gradient-to-r from-amber-50/80 via-amber-50/30 to-paper-card dark:from-amber-950/40 dark:via-amber-950/20 dark:to-night-panel border-amber-200 dark:border-amber-800/60'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                {/* Status Badges */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      isRestaurantPublished
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
                        : 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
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
                    <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/60">
                      Live at /m/{activeRestaurant.public_code}
                    </span>
                  )}
                </div>

                {/* Status Title & Explanation */}
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-ink dark:text-cream font-heading">
                    {isRestaurantPublished
                      ? 'Your Restaurant Menu is Live'
                      : 'Restaurant Menu is in Draft Mode'}
                  </h3>
                  <p className="text-xs text-ink-muted dark:text-cream-muted mt-0.5 max-w-2xl leading-relaxed">
                    {isRestaurantPublished
                      ? 'Diners scanning table QR codes or visiting your public link can view your active categories and available dishes.'
                      : 'Your menu is currently hidden from diners. Once your menu is ready, publish it to make it visible to customers.'}
                  </p>
                </div>

                {/* If Published: Customer Menu URL with Copy and View */}
                {isRestaurantPublished && (
                  <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-paper-card dark:bg-night-panel border border-emerald-200 dark:border-emerald-800/60 rounded-xl px-3 py-2 text-xs font-mono text-ink dark:text-cream shadow-2xs">
                      <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <input ref={shareLinkInput} aria-label="Customer menu address" readOnly value={customerUrl}
                        className="min-w-0 w-full max-w-[240px] bg-transparent sm:max-w-md" />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopyCustomerUrl}
                        className="min-h-[40px] px-3 bg-paper-card hover:bg-paper-subtle dark:bg-night-panel dark:hover:bg-night-subtle text-ink dark:text-cream text-xs font-semibold rounded-xl border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                        title="Copy customer menu URL"
                      >
                        {copyLinkState?.copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-emerald-700 dark:text-emerald-300">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-ink-muted dark:text-cream-muted" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>

                      <a
                        href={customerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 bg-emerald-600 hover:bg-emerald-700 text-paper-card text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                        title="Open live customer menu in new tab"
                      >
                        <span>View Live Menu</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                    {copyLinkState && <p role="status" className="self-center text-xs">{copyLinkState.copied ? 'Menu link copied.' : 'Could not copy automatically. Select and copy the menu address.'}</p>}
                  </div>
                )}

                {/* If Draft: Readiness Checklist */}
                {!isRestaurantPublished && (
                  <div className="pt-1 flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
                    <span className="text-ink-muted dark:text-cream-muted font-medium text-[11px]">Publishing prerequisites:</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-[11px] ${
                        categories.length > 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                          : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20'
                      }`}
                    >
                      {categories.length > 0 ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>{categories.length} {categories.length === 1 ? 'category' : 'categories'} ready</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 text-rose-500" />
                          <span>At least 1 category required</span>
                        </>
                      )}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-[11px] ${
                        availableDishesCount > 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                          : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20'
                      }`}
                    >
                      {availableDishesCount > 0 ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>{availableDishesCount} {availableDishesCount === 1 ? 'available dish' : 'available dishes'} ready</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 text-rose-500" />
                          <span>At least 1 available dish required</span>
                        </>
                      )}
                    </span>
                  </div>
                )}
              </div>

              {/* Publication Action Buttons */}
              <div className="shrink-0 flex items-stretch sm:items-center gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-amber-200/60 dark:border-amber-800/40 lg:border-transparent">
                {isRestaurantPublished ? (
                  <button
                    onClick={() => {
                      setTargetPublishStatus(false);
                      setIsPublishModalOpen(true);
                    }}
                    className="min-h-[44px] px-4 bg-paper-card hover:bg-paper-subtle dark:bg-night-panel dark:hover:bg-night-subtle text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs w-full sm:w-auto"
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
                      className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 text-paper-card font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs disabled:opacity-40 disabled:cursor-not-allowed w-full sm:w-auto"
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
                      <span className="text-[10px] text-rose-600 dark:text-rose-400 font-medium text-center sm:text-right">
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
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border p-4 sm:p-5 rounded-3xl shadow-xs transition-colors">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-extrabold text-ink dark:text-cream font-heading">
                Menu Management
              </h2>
              <span className="text-xs bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border px-2.5 py-0.5 rounded-full font-semibold text-ink-muted dark:text-cream-muted">
                {categories.length} {categories.length === 1 ? 'category' : 'categories'} • {menuItems.length} dishes
              </span>
            </div>
            <p className="text-xs text-ink-muted dark:text-cream-muted mt-1">
              Organize categories, create dishes, and toggle visibility. Changes appear immediately on customer menus.
            </p>
          </div>

          {/* Action Buttons: Responsive & at least 44px tap targets */}
          <div className="flex flex-col flex-wrap items-stretch gap-2 sm:flex-row sm:items-center lg:justify-end w-full md:w-auto">
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <button
                onClick={() => void loadRestaurantMenu(selectedRestaurantId)}
                disabled={refreshingMenu}
                className="min-h-[44px] px-3.5 bg-paper-base hover:bg-paper-subtle dark:bg-night-subtle dark:hover:bg-night-border text-ink dark:text-cream rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-paper-border dark:border-night-border cursor-pointer transition-colors"
                title="Refresh menu"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingMenu ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              {/* Always visible Add Category button */}
              <button
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryModalOpen(true);
                }}
                className="min-h-[44px] px-4 bg-paper-subtle hover:bg-[#EAE5DC] dark:bg-night-subtle dark:hover:bg-night-border text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs"
              >
                <Plus className="w-4 h-4 text-brass" />
                <span>Add Category</span>
              </button>
            </div>

            {activeRestaurant && canManageRecommendations && <button type="button"
              onClick={() => {
                setTopDishPickerRestaurant(activeRestaurant.id);
                setActiveOwnerTab('recommendations');
              }}
              className="min-h-11 rounded-xl border border-brass/60 px-3.5 text-xs font-bold text-olive-deep hover:bg-paper-subtle focus-visible:outline-2 focus-visible:outline-brass dark:text-brass-light dark:hover:bg-night-subtle">
              Add existing dish to Top Dishes
            </button>}

            {/* Create Dish is separate from adding a recommendation. */}
            <button
              onClick={() => {
                setEditingItem(null);
                setDefaultDishCategoryId(null);
                setIsModalOpen(true);
              }}
              disabled={categories.length === 0}
              className="min-h-[44px] px-4 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base border border-brass/40 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs disabled:opacity-40 disabled:cursor-not-allowed w-full sm:w-auto"
              title={categories.length === 0 ? 'Create a category before creating dishes' : 'Create dish'}
            >
              <Plus className="w-4 h-4" />
              <span>Create dish</span>
            </button>
          </div>
        </div>

        {/* Category Dropdown, Dish Status Filter and Search Controls (Synchronized with visible dishes list) */}
        {categories.length > 0 && (
          <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 transition-colors">
            {/* Dish Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 text-ink-muted dark:text-cream-muted pointer-events-none" />
              <input
                type="text"
                value={dishSearchQuery}
                onChange={(e) => setDishSearchQuery(e.target.value)}
                placeholder="Search dishes by name, description, ingredients..."
                aria-label="Search dishes"
                className="w-full min-h-[42px] pl-10 pr-9 text-xs sm:text-sm rounded-xl bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border text-ink dark:text-cream placeholder:text-ink-muted dark:placeholder:text-cream-muted/60 focus:outline-none focus:border-brass transition-colors"
              />
              {dishSearchQuery && (
                <button
                  type="button"
                  onClick={() => setDishSearchQuery('')}
                  className="absolute right-2.5 p-1 text-ink-muted hover:text-ink dark:text-cream-muted dark:hover:text-cream cursor-pointer"
                  aria-label="Clear dish search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {/* Dish Status Filter: Active, Archived, All */}
              <div className="flex flex-wrap items-center gap-1 bg-paper-base dark:bg-night-subtle p-1 rounded-xl border border-paper-border dark:border-night-border shrink-0">
                <button
                  type="button"
                  onClick={() => setDishStatusFilter('active')}
                  aria-pressed={dishStatusFilter === 'active'}
                  className={`min-h-11 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 sm:flex-initial focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#88621E] dark:focus-visible:outline-brass-light ${
                    dishStatusFilter === 'active'
                      ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-2xs'
                      : 'text-ink-muted dark:text-cream-muted hover:text-ink dark:hover:text-cream'
                  }`}
                >
                  Active ({activeDishes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDishStatusFilter('archived')}
                  aria-pressed={dishStatusFilter === 'archived'}
                  className={`min-h-11 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 sm:flex-initial focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#88621E] dark:focus-visible:outline-brass-light ${
                    dishStatusFilter === 'archived'
                      ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-2xs'
                      : 'text-ink-muted dark:text-cream-muted hover:text-ink dark:hover:text-cream'
                  }`}
                >
                  Archived ({archivedDishes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDishStatusFilter('all')}
                  aria-pressed={dishStatusFilter === 'all'}
                  className={`min-h-11 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 sm:flex-initial focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#88621E] dark:focus-visible:outline-brass-light ${
                    dishStatusFilter === 'all'
                      ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base shadow-2xs'
                      : 'text-ink-muted dark:text-cream-muted hover:text-ink dark:hover:text-cream'
                  }`}
                >
                  All ({menuItems.length})
                </button>
              </div>

              {/* Category Dropdown (All categories + existing categories) */}
              <div className="relative min-w-0 sm:min-w-[180px] sm:max-w-xs flex items-center">
                <Filter className="w-4 h-4 absolute left-3 text-ink-muted dark:text-cream-muted pointer-events-none" />
                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => setCategorySelection(e.target.value === 'all' ? null : { restaurantId: selectedRestaurantId, categoryId: e.target.value })}
                  aria-label="Filter by category"
                  className="w-full min-h-11 pl-9 pr-8 text-xs sm:text-sm font-semibold rounded-xl bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border text-ink dark:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#88621E] dark:focus-visible:outline-brass-light appearance-none cursor-pointer truncate"
                >
                  <option value="all">All categories ({categories.length})</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 absolute right-2.5 text-ink-muted dark:text-cream-muted pointer-events-none" />
              </div>
            </div>
          </div>
        )}

        {/* Categories & Dish Sections */}
        {categories.length === 0 ? (
          /* Zero categories empty state with prominent Add Category button */
          <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-3xl p-6 sm:p-12 text-center shadow-xs space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-olive-deep/10 dark:bg-brass/10 text-olive-deep dark:text-brass flex items-center justify-center mx-auto shadow-xs">
              <Layers className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-ink dark:text-cream font-heading">
                Create Your First Menu Category
              </h3>
              <p className="text-xs text-ink-muted dark:text-cream-muted max-w-md mx-auto mt-1 leading-relaxed">
                Before adding dishes, organize your menu into categories (e.g. Starters, Main Courses, Sides, Desserts, Beverages). Once you add a category, the Create dish button activates immediately.
              </p>
            </div>

            <div className="pt-2">
              <button
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryModalOpen(true);
                }}
                className="min-h-[48px] px-6 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] active:scale-[0.99] text-paper-base dark:text-night-base font-bold text-xs rounded-xl inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Add Your First Category</span>
              </button>
            </div>
          </div>
        ) : categorizedItems.length === 0 ? (
          <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-3xl p-8 text-center shadow-xs space-y-2">
            <p className="text-sm font-bold text-ink dark:text-cream font-heading">No matching dishes</p>
            <p className="text-xs text-ink-muted dark:text-cream-muted max-w-md mx-auto">
              No dishes match your selected filter {selectedCategoryFilter !== 'all' ? `(${categories.find(c => String(c.id) === String(selectedCategoryFilter))?.name})` : ''} {dishSearchQuery ? `or search term "${dishSearchQuery}"` : ''}.
            </p>
            <button
              type="button"
              onClick={resetDishFilters}
              className="mt-3 px-4 py-2 bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base text-xs font-bold rounded-xl cursor-pointer active:scale-95 transition-all"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-6">
            {categorizedItems.map(({ category, items, hasPlacedDishes }) => (
              <section
                key={category.id}
                className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-3xl p-4 sm:p-5 shadow-xs transition-colors"
              >
                {/* Category Header with Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-paper-border dark:border-night-border gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-ink dark:text-cream font-heading capitalize">
                      {category.name}
                    </h3>
                    <span className="text-[11px] font-semibold text-ink-muted dark:text-cream-muted bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border px-2 py-0.5 rounded-full">
                      {items.length} {items.length === 1 ? 'dish' : 'dishes'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto pt-1 sm:pt-0">
                    <button type="button" aria-label={`Move ${category.name} up`} title="Move category up"
                      disabled={isReorderingCategories || categories.findIndex(item => String(item.id) === String(category.id)) <= 0}
                      onClick={() => void handleMoveCategory(category, -1)}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-paper-border dark:border-night-border text-sm font-bold disabled:opacity-40">↑</button>
                    <button type="button" aria-label={`Move ${category.name} down`} title="Move category down"
                      disabled={isReorderingCategories || categories.findIndex(item => String(item.id) === String(category.id)) >= categories.length - 1}
                      onClick={() => void handleMoveCategory(category, 1)}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-paper-border dark:border-night-border text-sm font-bold disabled:opacity-40">↓</button>
                    <div className="flex flex-wrap items-center gap-1.5">
                    <button type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setDefaultDishCategoryId(category.id);
                        setIsModalOpen(true);
                      }}
                      className={categoryDishAction}
                      title="Create a dish in this category"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Create dish</span>
                    </button>
                      {canManageRecommendations && <button type="button" className={categoryDishAction}
                        aria-expanded={openPlacementCategory === String(category.id)}
                        aria-controls={`category-placements-${category.id}`}
                        aria-label={`Add existing dish to ${category.name}`}
                        onClick={() => setOpenPlacementCategory(value => value === String(category.id) ? undefined : String(category.id))}>
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add existing dish</span>
                      </button>}
                    </div>

                    <button
                      onClick={() => {
                        setEditingCategory(category);
                        setIsCategoryModalOpen(true);
                      }}
                      className="min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle hover:text-ink dark:hover:text-cream bg-paper-subtle dark:bg-night-subtle sm:bg-transparent rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
                      className="min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-ink-muted dark:text-cream-muted hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 bg-paper-subtle dark:bg-night-subtle sm:bg-transparent rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      title="Delete category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {canManageRecommendations && selectedRestaurantId && <OwnerCategoryPlacements
                  key={selectedRestaurantId + ':' + category.id}
                  restaurantId={selectedRestaurantId} category={category} menu={menuItems}
                  open={openPlacementCategory === String(category.id)} links={placements.links} retry={placements.reload} applyChange={placements.applyChange}
                  searchFilter={dishSearchQuery.trim().toLowerCase()} statusFilter={dishStatusFilter} />}
                {items.length === 0 && !hasPlacedDishes ? (
                  <div className="py-4 text-center bg-paper-base dark:bg-night-base rounded-2xl border border-dashed border-paper-border dark:border-night-border p-4">
                    <p className="text-xs text-ink-muted dark:text-cream-muted mb-2">
                      No dishes in &ldquo;{category.name}&rdquo; yet.
                    </p>
                    <button
                      onClick={() => {
                        setEditingItem(null);
                        setDefaultDishCategoryId(category.id);
                        setIsModalOpen(true);
                      }}
                      className="min-h-[44px] px-4 bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border hover:bg-paper-subtle dark:hover:bg-night-subtle text-ink dark:text-cream rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-brass" />
                      <span>Create dish in {category.name}</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-paper-border dark:divide-night-border">
                    {items.map((item) => {
                      const formattedPrice = formatPrice(Number(item.price));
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
                              className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border shrink-0 cursor-pointer group hover:border-brass transition-colors shadow-xs"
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
                                <div className="w-full h-full flex flex-col items-center justify-center text-ink-muted dark:text-cream-muted p-1 text-center bg-paper-subtle dark:bg-night-subtle">
                                  <Camera className="w-5 h-5 text-ink-muted/60 dark:text-cream-muted/60 group-hover:text-brass transition-colors" />
                                  <span className="text-[9px] text-ink-muted dark:text-cream-muted mt-0.5 font-medium leading-none">
                                    {item.poster_path ? 'Photo' : '+ Photo'}
                                  </span>
                                </div>
                              )}

                              {item.active_model_id && (
                                <div className="absolute bottom-1 right-1 bg-[#182019]/85 text-brass-light border border-brass/40 p-0.5 rounded backdrop-blur-xs">
                                  <Box className="w-2.5 h-2.5 text-brass" />
                                </div>
                              )}
                            </div>

                            {/* Dish text info */}
                            <div className="flex-1 min-w-0 pr-0 sm:pr-3">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <h4
                                  className={`text-sm font-bold font-heading truncate ${
                                    item.is_archived
                                      ? 'text-ink-muted dark:text-cream-muted opacity-75'
                                      : item.is_available
                                      ? 'text-ink dark:text-cream'
                                      : 'text-ink-muted dark:text-cream-muted line-through'
                                  }`}
                                >
                                  {item.name}
                                </h4>

                                {/* Archived Status Badge */}
                                {item.is_archived && (
                                  <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 border border-amber-300 dark:border-amber-700/80 text-[10px] font-bold px-1.5 py-0.5 rounded">
                                    Archived
                                  </span>
                                )}

                                {/* Photo Attached Indicator */}
                                {item.poster_path && (
                                  <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-semibold px-1.5 py-0.5 rounded">
                                    Photo
                                  </span>
                                )}

                                {/* 3D Model Status Badge - simply 3D */}
                                {item.active_model_id ? (
                                  <span className="inline-flex items-center gap-1 bg-olive-deep dark:bg-night-subtle text-paper-base dark:text-brass-light border border-brass/40 text-[10px] font-bold px-1.5 py-0.5 rounded">
                                    <Box className="w-2.5 h-2.5 text-brass" />
                                    3D
                                  </span>
                                ) : item.model_status ? (
                                  <span className="inline-flex items-center gap-1 bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border text-ink-muted dark:text-cream-muted text-[10px] font-medium px-1.5 py-0.5 rounded">
                                    <Clock className="w-2.5 h-2.5" />
                                    {item.model_status}
                                  </span>
                                ) : null}
                              </div>

                              {item.description ? (
                                <p className="text-xs text-ink-muted dark:text-cream-muted line-clamp-2 sm:line-clamp-1 mb-1.5">
                                  {item.description}
                                </p>
                              ) : null}

                              {/* Schema-backed Dish Details Preview: portion size, prep time, ingredients */}
                              {(item.portion_size || item.preparation_time_minutes || (item.ingredients && (Array.isArray(item.ingredients) ? item.ingredients.length > 0 : item.ingredients.trim() !== ''))) && (
                                <div className="flex items-center gap-2 mb-1.5 flex-wrap text-[11px] text-ink-muted dark:text-cream-muted">
                                  {item.portion_size && (
                                    <span className="inline-flex items-center gap-1 bg-paper-subtle dark:bg-night-subtle px-2 py-0.5 rounded border border-paper-border dark:border-night-border font-medium text-[10px]">
                                      <Utensils className="w-2.5 h-2.5 text-brass" />
                                      {item.portion_size}
                                    </span>
                                  )}
                                  {item.preparation_time_minutes && (
                                    <span className="inline-flex items-center gap-1 bg-paper-subtle dark:bg-night-subtle px-2 py-0.5 rounded border border-paper-border dark:border-night-border font-medium text-[10px]">
                                      <Clock className="w-2.5 h-2.5 text-brass" />
                                      {item.preparation_time_minutes} min
                                    </span>
                                  )}
                                  {item.ingredients && (
                                    <span className="truncate max-w-[200px] sm:max-w-xs text-[10px] text-ink-muted/85 dark:text-cream-muted/85">
                                      {Array.isArray(item.ingredients) ? item.ingredients.join(', ') : item.ingredients}
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="flex items-center gap-3">
                                <span className="text-xs font-extrabold text-brass-deep dark:text-brass font-heading">
                                  {formattedPrice}
                                </span>

                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                    item.is_archived
                                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60'
                                      : item.is_available
                                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                                      : 'bg-ink-muted/10 text-ink-muted dark:text-cream-muted'
                                  }`}
                                >
                                  {item.is_archived ? 'Archived' : item.is_available ? 'Available' : 'Hidden'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons: min 44px tap targets */}
                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 self-stretch sm:self-center justify-end pt-1 sm:pt-0 flex-wrap sm:flex-nowrap">
                            {/* Toggle Availability (Active dishes only) */}
                            {!item.is_archived && (
                              <button
                                onClick={() => handleToggleAvailability(item)}
                                disabled={isToggling}
                                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer flex-1 sm:flex-initial ${
                                  item.is_available
                                    ? 'bg-paper-base dark:bg-night-subtle border-paper-border dark:border-night-border text-ink dark:text-cream hover:border-brass'
                                    : 'bg-olive-deep dark:bg-brass border-olive-deep dark:border-brass text-paper-base dark:text-night-base hover:bg-olive-rich'
                                } disabled:opacity-50`}
                                title={item.is_available ? 'Hide dish from menu' : 'Make dish visible'}
                              >
                                {isToggling ? (
                                  <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                ) : item.is_available ? (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5 text-ink-muted dark:text-cream-muted" />
                                    <span>Hide</span>
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Show</span>
                                  </>
                                )}
                              </button>
                            )}

                            {/* Archive / Restore Button */}
                            <button
                              onClick={() => handleToggleArchived(item)}
                              disabled={archivingId === item.id}
                              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer flex-1 sm:flex-initial ${
                                item.is_archived
                                  ? 'bg-amber-100/60 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-200/60'
                                  : 'bg-paper-base dark:bg-night-subtle border-paper-border dark:border-night-border text-ink-muted dark:text-cream-muted hover:text-ink dark:hover:text-cream'
                              } disabled:opacity-50`}
                              title={item.is_archived ? 'Restore dish to active menu' : 'Archive dish from menu'}
                            >
                              {archivingId === item.id ? (
                                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                              ) : item.is_archived ? (
                                <>
                                  <ArchiveRestore className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                                  <span>Restore</span>
                                </>
                              ) : (
                                <>
                                  <Archive className="w-3.5 h-3.5" />
                                  <span>Archive</span>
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
                              className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border hover:border-brass text-ink dark:text-cream flex items-center justify-center gap-1.5 transition-colors cursor-pointer flex-1 sm:flex-initial"
                              title="Edit price and details"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-ink-muted dark:text-cream-muted" />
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
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Edit / Create Dish Dialog */}
      <DishModal
        key={'dish:' + selectedRestaurantId}
        isOpen={menuReady && isModalOpen}
        onClose={() => {
          topDishCreationRestaurant.current = null;
          setIsModalOpen(false);
          setDefaultDishCategoryId(null);
        }}
        categories={categories}
        initialItem={editingItem}
        defaultCategoryId={defaultDishCategoryId}
        currency={CURRENCY_CODE}
        restaurantId={selectedRestaurantId}
        onSave={handleSaveDish}
        onPhotoUploadedAfterRetry={handlePhotoUploadedAfterRetry}
        onDishSaved={async (savedItem) => {
          if (!editingItem && savedItem.restaurant_id === selectedRestaurantId &&
            topDishCreationRestaurant.current === savedItem.restaurant_id) {
            topDishCreationRestaurant.current = null;
            setRecentTopDish({ restaurantId: savedItem.restaurant_id, id: String(savedItem.id) });
          }
          setMenuItems((prev) => {
            const exists = prev.some((i) => i.id === savedItem.id);
            if (exists) {
              return prev.map((i) => (i.id === savedItem.id ? savedItem : i));
            }
            return [...prev, savedItem];
          });
          setActionNotice(`Saved "${savedItem.name}" successfully!`);
          setTimeout(() => setActionNotice(null), 4000);

          if (selectedRestaurantId) await loadRestaurantMenu(selectedRestaurantId);
        }}
      />

      {/* Category Modal (Create & Rename) */}
      <CategoryModal
        key={'category:' + selectedRestaurantId}
        isOpen={menuReady && isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        initialCategory={editingCategory}
        onSave={handleSaveCategory}
      />

      {/* Delete Category Confirmation Dialog */}
      <DeleteCategoryModal
        key={'delete-category:' + selectedRestaurantId}
        isOpen={menuReady && isDeleteCategoryModalOpen}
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
        key={'publish:' + selectedRestaurantId}
        isOpen={menuReady && isPublishModalOpen}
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
