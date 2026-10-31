import React, { useState } from 'react';
import { createRestaurant, generateSlug } from '../../lib/ownerApi';
import {
  Utensils,
  Store,
  Globe,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  LogOut,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';

interface OwnerOnboardingProps {
  userEmail: string | null;
  onCreated: (newRestaurantId: string) => Promise<void> | void;
  onRefresh: () => void;
  onLogout: () => void;
}

export const OwnerOnboarding: React.FC<OwnerOnboardingProps> = ({
  userEmail,
  onCreated,
  onRefresh,
  onLogout,
}) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [isSlugCustomized, setIsSlugCustomized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setName(newName);
    if (!isSlugCustomized) {
      setSlug(generateSlug(newName));
    }
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsSlugCustomized(true);
    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const cleanName = name.trim();
    const cleanSlug = slug.trim().toLowerCase();

    if (!cleanName) {
      setErrorMessage('Please enter your restaurant name.');
      return;
    }

    if (!cleanSlug || cleanSlug.length < 2) {
      setErrorMessage('Please enter a valid slug (at least 2 characters).');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const { data: newId, error, isDuplicateSlug } = await createRestaurant(cleanName, cleanSlug);

    setLoading(false);

    if (error || !newId) {
      if (isDuplicateSlug) {
        setErrorMessage(
          `The web link "${cleanSlug}" is already taken by another restaurant. Please customize the slug above.`
        );
      } else {
        setErrorMessage(error || 'Failed to create restaurant. Please try again.');
      }
      return;
    }

    // Success: Notify parent to refresh memberships and select new restaurant
    await onCreated(newId);
  };

  const handleRefreshClick = async () => {
    setChecking(true);
    await onRefresh();
    setTimeout(() => setChecking(false), 600);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#131714] text-[#1C2520] dark:text-[#F5F2EB] flex flex-col transition-colors">
      {/* Top Header */}
      <header className="bg-[#FAF8F5] dark:bg-[#131714] border-b border-[#E6E2D8] dark:border-[#2F3B32] px-4 py-3 shadow-xs">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#283618] dark:bg-[#C5A059] text-[#FAF8F5] dark:text-[#131714] flex items-center justify-center">
              <Utensils className="w-4 h-4 text-[#C5A059] dark:text-[#131714]" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9E7B35] dark:text-[#C5A059] block leading-none">
                Owner Portal
              </span>
              <h1 className="text-sm font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
                Restaurant Setup
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {userEmail && (
              <span className="text-xs text-[#636D64] dark:text-[#9BA69C] hidden sm:inline truncate max-w-[200px]">
                {userEmail}
              </span>
            )}
            <ThemeToggle />
            <button
              onClick={onLogout}
              className="text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 flex flex-col justify-center">
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-3xl p-6 sm:p-8 shadow-xs space-y-6 transition-colors">
          {/* Welcome heading */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#283618]/10 dark:bg-[#C5A059]/10 text-[#283618] dark:text-[#C5A059] flex items-center justify-center mx-auto shadow-xs">
              <Store className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              Create Your Restaurant
            </h2>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] max-w-sm mx-auto leading-relaxed">
              Set up your restaurant profile to start organizing your menu, setting availability, and preparing 3D Augmented Reality dish models.
            </p>
          </div>

          {/* Creation Form */}
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {errorMessage && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{errorMessage}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="onboarding-restaurant-name"
                className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1"
              >
                Restaurant Name *
              </label>
              <input
                id="onboarding-restaurant-name"
                type="text"
                required
                disabled={loading}
                placeholder="e.g. Bella Vista Kitchen"
                value={name}
                onChange={handleNameChange}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FAF8F5] dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus:outline-none focus:border-[#C5A059]"
              />
            </div>

            <div>
              <label
                htmlFor="onboarding-restaurant-slug"
                className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1"
              >
                Restaurant Slug *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#636D64] dark:text-[#9BA69C]">
                  <Globe className="w-3.5 h-3.5" />
                </div>
                <input
                  id="onboarding-restaurant-slug"
                  type="text"
                  required
                  disabled={loading}
                  placeholder="bella-vista-kitchen"
                  value={slug}
                  onChange={handleSlugChange}
                  className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FAF8F5] dark:bg-[#242D26] text-sm font-mono text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus:outline-none focus:border-[#C5A059]"
                />
              </div>
              <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] mt-1">
                Unique identifier for web links (lowercase letters, numbers, and hyphens).
              </p>
            </div>

            {/* Unpublished Notice */}
            <div className="bg-[#FAF8F5] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-2xl p-3.5 flex items-start gap-2.5 text-[11px] text-[#636D64] dark:text-[#9BA69C] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#283618] dark:text-[#C5A059] shrink-0 mt-0.5" />
              <p>
                Your new restaurant menu is kept in an <strong className="text-[#1C2520] dark:text-[#F5F2EB]">unpublished state</strong> initially. Empty menus are never exposed publicly until you add your categories and dishes.
              </p>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading || !name.trim() || !slug.trim()}
                className="w-full min-h-[48px] bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] active:scale-[0.99] text-[#FAF8F5] dark:text-[#131714] font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 shadow-xs"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Create Restaurant &amp; Open Dashboard</span>
                    <ArrowRight className="w-4 h-4 text-[#C5A059] dark:text-[#131714]" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Secondary Actions */}
          <div className="pt-4 border-t border-[#E6E2D8] dark:border-[#2F3B32] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <button
              onClick={handleRefreshClick}
              disabled={checking}
              className="text-[#636D64] hover:text-[#1C2520] dark:text-[#9BA69C] dark:hover:text-[#F5F2EB] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>Already assigned? Check access</span>
            </button>

            <a
              href="/m/demo?t=4"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#283618] dark:text-[#C5A059] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Explore Demo Customer Menu</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </main>
    </div>
  );
};
