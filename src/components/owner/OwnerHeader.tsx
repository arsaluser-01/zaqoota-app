import { OwnerRestaurant, RestaurantMembership } from '../../types/owner';
import { Utensils, LogOut, ExternalLink, ChevronDown, Store, Plus } from 'lucide-react';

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
    <header className="bg-[#FFFFFF] border-b border-[#E3E6E3] sticky top-0 z-30 px-3 sm:px-4 py-2.5 sm:py-3 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Left: Branding & Multi-restaurant Selector */}
        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1C2526] text-[#FFFFFF] flex items-center justify-center shrink-0">
              <Utensils className="w-5 h-5 text-[#C8372D]" />
            </div>
            <div className="min-w-0 max-w-[180px] sm:max-w-xs">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C8372D] leading-none">
                  Owner Portal
                </span>
                {currentRestaurant && (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                      currentRestaurant.is_published
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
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
              <h1 className="text-base font-extrabold text-[#1C2526] font-heading leading-tight truncate">
                {currentRestaurant?.name || 'Zaqoota'}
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
                  <Store className="w-3.5 h-3.5 absolute left-3 text-[#6B7678] pointer-events-none" />
                  <select
                    id="restaurant-select"
                    value={selectedRestaurantId}
                    onChange={(e) => onSelectRestaurant(e.target.value)}
                    className="appearance-none pl-9 pr-8 min-h-[44px] text-xs font-semibold bg-[#F6F7F5] border border-[#E3E6E3] rounded-xl text-[#1C2526] focus:outline-none focus:border-[#1C2526] cursor-pointer max-w-[150px] sm:max-w-none truncate"
                  >
                    {memberships.map(({ restaurant, membership }) => (
                      <option key={restaurant.id} value={restaurant.id}>
                        {restaurant.name} ({restaurant.is_published ? 'Published' : 'Draft'} • {membership.role})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 text-[#6B7678] pointer-events-none" />
                </div>
              </div>
            )}

            {/* Clearly labeled Add Another Restaurant button */}
            {onCreateRestaurant && (
              <button
                onClick={onCreateRestaurant}
                className="min-h-[44px] px-3 bg-[#F6F7F5] hover:bg-[#EBECE8] text-[#1C2526] rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-[#E3E6E3] transition-colors cursor-pointer"
                title="Add another restaurant"
              >
                <Plus className="w-3.5 h-3.5 text-[#C8372D]" />
                <span className="hidden sm:inline">Add Another Restaurant</span>
                <span className="sm:hidden">+ Add Restaurant</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Public Menu Link, User Info & Logout */}
        <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-[#E3E6E3]">
          {currentRestaurant?.public_code && (
            <a
              href={`/m/${encodeURIComponent(currentRestaurant.public_code)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                currentRestaurant.is_published
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-[#F6F7F5] hover:bg-[#EBECE8] text-[#1C2526] border-[#E3E6E3]'
              }`}
              title="Open public customer menu"
            >
              <span>View Live Menu</span>
              <ExternalLink className={`w-3.5 h-3.5 ${currentRestaurant.is_published ? 'text-emerald-600' : 'text-[#6B7678]'}`} />
            </a>
          )}

          <div className="flex items-center gap-2">
            {userEmail && (
              <span className="hidden lg:inline-block text-xs text-[#6B7678] max-w-[150px] truncate px-1">
                {userEmail}
              </span>
            )}

            <button
              onClick={onLogout}
              className="min-h-[44px] px-3 text-[#C8372D] hover:bg-[#C8372D]/10 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-transparent"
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
