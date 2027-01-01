import React from 'react';
import { buildPublicMenuUrl } from '../../lib/publicMenuUrl';
import { OwnerRestaurant, RestaurantMembership } from '../../types/owner';
import { ThemeToggle } from '../ThemeToggle';
import { LogOut, ExternalLink, ChevronDown, Store, Plus } from 'lucide-react';
import { DaavaroMark } from '../DaavaroLogo';

interface OwnerHeaderProps {
  userEmail: string | null;
  memberships: { membership: RestaurantMembership; restaurant: OwnerRestaurant }[];
  selectedRestaurantId: string;
  onSelectRestaurant: (id: string) => void;
  onCreateRestaurant?: () => void;
  onLogout: () => void;
}

export const OwnerHeader: React.FC<OwnerHeaderProps> = ({
  userEmail,
  memberships,
  selectedRestaurantId,
  onSelectRestaurant,
  onCreateRestaurant,
  onLogout,
}) => {
  const currentMembership = memberships.find(
    (m) => m.restaurant.id === selectedRestaurantId
  );
  const currentRestaurant = currentMembership?.restaurant;

  return (
    <header className="bg-paper-base dark:bg-night-base border-b border-paper-border dark:border-night-border sticky top-0 z-30 py-2.5 sm:py-3 shadow-xs transition-colors">
      <div className="mx-auto flex w-full max-w-[100rem] flex-col px-3 sm:px-4 xl:px-6 md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Left: Branding & Multi-restaurant Selector */}
        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5">
            <DaavaroMark className="size-9" />
            <div className="min-w-0 max-w-[180px] sm:max-w-xs">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brass-deep dark:text-brass leading-none">
                  Owner Portal
                </span>
                {currentRestaurant && (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                      currentRestaurant.is_published
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                        : 'bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        currentRestaurant.is_published ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    {currentRestaurant.is_published ? 'Published' : 'Draft'}
                  </span>
                )}
              </div>
              <h1 className="text-base font-extrabold text-ink dark:text-cream font-heading leading-tight truncate capitalize">
                {currentRestaurant?.name || 'Daavaro'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Restaurant Selector Dropdown */}
            {memberships.length > 1 && (
              <div className="relative">
                <label htmlFor="restaurant-select" className="sr-only">
                  Switch Restaurant
                </label>
                <div className="relative flex items-center">
                  <Store className="w-3.5 h-3.5 absolute left-3 text-ink-muted dark:text-cream-muted pointer-events-none" />
                  <select
                    id="restaurant-select"
                    value={selectedRestaurantId}
                    onChange={(e) => onSelectRestaurant(e.target.value)}
                    className="appearance-none pl-9 pr-8 min-h-[44px] text-xs font-semibold bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-xl text-ink dark:text-cream focus:outline-none focus:border-brass cursor-pointer max-w-[150px] sm:max-w-none truncate shadow-2xs"
                  >
                    {memberships.map(({ restaurant, membership }) => (
                      <option key={restaurant.id} value={restaurant.id}>
                        {restaurant.name} ({restaurant.is_published ? 'Published' : 'Draft'} • {membership.role})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 text-ink-muted dark:text-cream-muted pointer-events-none" />
                </div>
              </div>
            )}

            {/* Clearly labeled Add Another Restaurant button */}
            {onCreateRestaurant && (
              <button
                type="button"
                onClick={onCreateRestaurant}
                className="min-h-[44px] px-3 bg-paper-card hover:bg-paper-subtle dark:bg-night-panel dark:hover:bg-night-subtle text-ink dark:text-cream rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-paper-border dark:border-night-border hover:border-brass transition-colors cursor-pointer shadow-2xs"
                title="Add another restaurant"
              >
                <Plus className="w-3.5 h-3.5 text-brass" />
                <span className="hidden sm:inline">Add Another Restaurant</span>
                <span className="sm:hidden">+ Add Restaurant</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Public Menu Link, User Info, Theme Toggle & Logout */}
        <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-paper-border dark:border-night-border">
          {currentRestaurant?.public_code && (
            <a
              href={buildPublicMenuUrl(currentRestaurant.public_code)}
              target="_blank"
              rel="noopener noreferrer"
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors shadow-2xs ${
                currentRestaurant.is_published
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700'
                  : 'bg-paper-card hover:bg-paper-subtle text-ink border-paper-border dark:bg-night-panel dark:text-cream dark:border-night-border'
              }`}
              title="Open public customer menu"
            >
              <span>View Live Menu</span>
              <ExternalLink className={`w-3.5 h-3.5 ${currentRestaurant.is_published ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-muted'}`} />
            </a>
          )}

          <div className="flex items-center gap-2">
            {userEmail && (
              <span className="hidden lg:inline-block text-xs text-ink-muted dark:text-cream-muted max-w-[150px] truncate px-1">
                {userEmail}
              </span>
            )}

            {/* Theme Toggle Button on Top Right */}
            <ThemeToggle />

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-3 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-transparent"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
