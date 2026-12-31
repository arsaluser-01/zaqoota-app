import { CURRENCY_CODE } from '../../lib/currency';
import { buildPublicMenuUrl } from '../../lib/publicMenuUrl';
import React from 'react';
import { OwnerRestaurant, OwnerCategory, OwnerMenuItem } from '../../types/owner';
import {
  Utensils,
  Layers,
  Eye,
  Box,
  Globe,
  Plus,
  QrCode,
  ArrowRight,
  ExternalLink,
  Palette,
  Tag,
  Sparkles,
  Image,
} from 'lucide-react';

interface OwnerOverviewProps {
  restaurant: OwnerRestaurant;
  categories: OwnerCategory[];
  menuItems: OwnerMenuItem[];
  onNavigateTab: (tab: 'menu' | 'branding' | 'promotions' | 'qr') => void;
  onOpenAddDish: () => void;
  onOpenAddCategory: () => void;
  onOpenPublishModal: () => void;
}

export const OwnerOverview: React.FC<OwnerOverviewProps> = ({
  restaurant,
  categories,
  menuItems,
  onNavigateTab,
  onOpenAddDish,
  onOpenAddCategory,
  onOpenPublishModal,
}) => {
  const isPublished = Boolean(restaurant.is_published);
  const totalCategories = categories.length;
  const activeDishes = menuItems.filter((item) => !item.is_archived);
  const archivedDishes = menuItems.filter((item) => Boolean(item.is_archived));
  const totalDishes = activeDishes.length;
  const availableDishes = activeDishes.filter((item) => item.is_available).length;
  const unavailableDishes = totalDishes - availableDishes;
  const dishesWith3D = activeDishes.filter(
    (item) => Boolean(item.active_model_id || item.model?.glb_path)
  ).length;
  const dishesWithPhotos = activeDishes.filter(
    (item) => item.poster_path && item.poster_path.trim() !== ''
  ).length;

  const publicUrl = buildPublicMenuUrl(restaurant.public_code);

  return (
    <div className="space-y-6">
      {/* Overview Header Card */}
      <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] p-5 sm:p-6 rounded-3xl shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
                {restaurant.name}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                  isPublished
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isPublished ? 'bg-emerald-600' : 'bg-amber-600'}`} />
                {isPublished ? 'Published' : 'Draft Mode'}
              </span>
            </div>
            {restaurant.slogan && (
              <p className="text-xs text-[#283618] dark:text-[#C5A059] font-medium italic mt-0.5">
                &ldquo;{restaurant.slogan}&rdquo;
              </p>
            )}
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1.5">
              Public code: <code className="font-mono text-[#283618] dark:text-[#EADCB9]">{restaurant.public_code}</code> • Currency: {CURRENCY_CODE}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <a
              href={`/staff?restaurant=${encodeURIComponent(restaurant.id)}`}
              aria-label="Open live restaurant operations"
              className="min-h-[42px] px-3.5 bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] text-[#FAF8F5] dark:text-[#131714] font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Live operations</span>
            </a>
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-3.5 bg-[#FAF8F5] hover:bg-[#F3EFEA] dark:bg-[#242D26] dark:hover:bg-[#2F3B32] text-[#283618] dark:text-[#EADCB9] border border-[#E6E2D8] dark:border-[#2F3B32] font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Menu</span>
            </a>
            <button
              type="button"
              onClick={onOpenPublishModal}
              className="min-h-[42px] px-3.5 bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] text-[#FAF8F5] dark:text-[#131714] font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isPublished ? 'Manage Status' : 'Publish Menu'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Real Count Metrics Grid (Only already-loaded counts, no mock data) */}
      <div className="stagger grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Dishes */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] p-4 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between text-[#636D64] dark:text-[#9BA69C] mb-2">
            <span className="text-xs font-semibold">Active Dishes</span>
            <Utensils className="w-4 h-4 text-[#C5A059]" />
          </div>
          <p className="text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
            {totalDishes}
          </p>
          <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] mt-1">
            Across {totalCategories} {totalCategories === 1 ? 'category' : 'categories'} {archivedDishes.length > 0 ? `(${archivedDishes.length} archived)` : ''}
          </p>
        </div>

        {/* Available / Visible */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] p-4 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between text-[#636D64] dark:text-[#9BA69C] mb-2">
            <span className="text-xs font-semibold">Available</span>
            <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 font-heading">
            {availableDishes}
          </p>
          <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] mt-1">
            {unavailableDishes} marked unavailable
          </p>
        </div>

        {/* 3D / AR Models */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] p-4 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between text-[#636D64] dark:text-[#9BA69C] mb-2">
            <span className="text-xs font-semibold">3D / AR Models</span>
            <Box className="w-4 h-4 text-[#C5A059]" />
          </div>
          <p className="text-2xl font-extrabold text-[#283618] dark:text-[#EADCB9] font-heading">
            {dishesWith3D}
          </p>
          <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] mt-1">
            {dishesWithPhotos} with photo cover
          </p>
        </div>

        {/* Categories */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] p-4 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between text-[#636D64] dark:text-[#9BA69C] mb-2">
            <span className="text-xs font-semibold">Categories</span>
            <Layers className="w-4 h-4 text-[#C5A059]" />
          </div>
          <p className="text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
            {totalCategories}
          </p>
          <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] mt-1">
            Active menu sections
          </p>
        </div>
      </div>

      {/* Quick Action Cards */}
      <div className="stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Manage Menu */}
        <button
          type="button"
          onClick={() => onNavigateTab('menu')}
          className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#C5A059] dark:hover:border-[#C5A059] p-4 sm:p-5 rounded-2xl shadow-xs text-left cursor-pointer transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-[#F3EFEA] dark:bg-[#242D26] text-[#283618] dark:text-[#EADCB9] flex items-center justify-center mb-3 group-hover:bg-[#283618] group-hover:text-[#FAF8F5] transition-colors">
              <Utensils className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              Menu & Dishes
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 leading-relaxed">
              Dishes, categories, portion size, prep time, ingredients, and archive.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#283618] dark:text-[#C5A059] mt-4">
            <span>Manage Menu</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* Branding & Visuals */}
        <button
          type="button"
          onClick={() => onNavigateTab('branding')}
          className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#C5A059] dark:hover:border-[#C5A059] p-4 sm:p-5 rounded-2xl shadow-xs text-left cursor-pointer transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-[#F3EFEA] dark:bg-[#242D26] text-[#283618] dark:text-[#EADCB9] flex items-center justify-center mb-3 group-hover:bg-[#283618] group-hover:text-[#FAF8F5] transition-colors">
              <Palette className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              Branding & Identity
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 leading-relaxed">
              Logo, hero cover banner, restaurant slogan, and customer header preview.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#283618] dark:text-[#C5A059] mt-4">
            <span>Edit Branding</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* Special Promotions */}
        <button
          type="button"
          onClick={() => onNavigateTab('promotions')}
          className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#C5A059] dark:hover:border-[#C5A059] p-4 sm:p-5 rounded-2xl shadow-xs text-left cursor-pointer transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-[#F3EFEA] dark:bg-[#242D26] text-[#283618] dark:text-[#EADCB9] flex items-center justify-center mb-3 group-hover:bg-[#283618] group-hover:text-[#FAF8F5] transition-colors">
              <Tag className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              Special Offers & Promos
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 leading-relaxed">
              Create and toggle active promotional banners visible at the top of your menu.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#283618] dark:text-[#C5A059] mt-4">
            <span>Manage Promotions</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* Generate QR Codes */}
        <button
          type="button"
          onClick={() => onNavigateTab('qr')}
          className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#C5A059] dark:hover:border-[#C5A059] p-4 sm:p-5 rounded-2xl shadow-xs text-left cursor-pointer transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-[#F3EFEA] dark:bg-[#242D26] text-[#283618] dark:text-[#EADCB9] flex items-center justify-center mb-3 group-hover:bg-[#283618] group-hover:text-[#FAF8F5] transition-colors">
              <QrCode className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              Real Scannable QR Codes
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 leading-relaxed">
              Generate scannable QR codes for your live menu and specific table links.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#283618] dark:text-[#C5A059] mt-4">
            <span>Generate & Download</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
      </div>

      {/* Category Breakdown (Real Data) */}
      <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              Category Breakdown
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-0.5">
              Overview of dish counts and 3D readiness per category
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('menu')}
            className="text-xs font-bold text-[#283618] dark:text-[#C5A059] hover:underline cursor-pointer"
          >
            View in Menu &rarr;
          </button>
        </div>

        {categories.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#636D64] dark:text-[#9BA69C]">
            No categories created yet. Click &ldquo;+ Category&rdquo; to begin organizing your menu.
          </div>
        ) : (
          <div className="divide-y divide-[#E6E2D8] dark:divide-[#2F3B32]">
            {categories.map((cat) => {
              const catDishes = menuItems.filter(
                (item) => String(item.category_id) === String(cat.id)
              );
              const catAvailable = catDishes.filter((i) => i.is_available).length;
              const cat3D = catDishes.filter((i) => Boolean(i.active_model_id || i.model?.glb_path)).length;

              return (
                <div key={cat.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-[#1C2520] dark:text-[#F5F2EB] truncate">
                      {cat.name}
                    </span>
                    <span className="text-[11px] text-[#636D64] dark:text-[#9BA69C]">
                      ({catDishes.length} {catDishes.length === 1 ? 'dish' : 'dishes'})
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[#636D64] dark:text-[#9BA69C]">
                      <strong className="text-emerald-700 dark:text-emerald-400 font-semibold">{catAvailable}</strong> available
                    </span>
                    {cat3D > 0 && (
                      <span className="inline-flex items-center gap-1 bg-[#283618] dark:bg-[#242D26] text-[#FAF8F5] dark:text-[#EADCB9] border border-[#C5A059]/40 text-[10px] font-bold px-1.5 py-0.5 rounded">
                        <Box className="w-2.5 h-2.5 text-[#C5A059]" />
                        {cat3D} 3D
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
