import React, { useState } from 'react';
import { createRestaurant, generateSlug } from '../../lib/ownerApi';
import { X, Store, ArrowRight, AlertCircle, Globe } from 'lucide-react';

interface CreateRestaurantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (newRestaurantId: string) => void;
}

export const CreateRestaurantModal: React.FC<CreateRestaurantModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [isSlugCustomized, setIsSlugCustomized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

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
      setErrorMessage('Please enter a restaurant name.');
      return;
    }

    if (!cleanSlug || cleanSlug.length < 2) {
      setErrorMessage('Please provide a valid slug (at least 2 characters).');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const { data: newId, error, isDuplicateSlug } = await createRestaurant(cleanName, cleanSlug);

    setLoading(false);

    if (error || !newId) {
      if (isDuplicateSlug) {
        setErrorMessage('This restaurant slug is already taken. Please try another name or slug.');
      } else {
        setErrorMessage(error || 'Failed to create restaurant. Please try again.');
      }
      return;
    }

    // Success
    onCreated(newId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-night-base/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div className="animate-scale-up bg-paper-card dark:bg-night-panel text-ink dark:text-cream w-full max-w-md rounded-3xl border border-paper-border dark:border-night-border shadow-xl overflow-hidden my-8 transition-colors">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-paper-border dark:border-night-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base flex items-center justify-center">
              <Store className="w-4 h-4 text-brass dark:text-night-base" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink dark:text-cream font-heading">
                Add Another Restaurant
              </h2>
              <p className="text-[11px] text-ink-muted dark:text-cream-muted">
                Create an additional restaurant profile
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="modal-restaurant-name"
              className="block text-xs font-semibold text-ink dark:text-cream mb-1"
            >
              Restaurant Name *
            </label>
            <input
              id="modal-restaurant-name"
              type="text"
              required
              placeholder="e.g. Bella Vista Kitchen"
              value={name}
              onChange={handleNameChange}
              disabled={loading}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle text-sm text-ink dark:text-cream placeholder:text-ink-muted dark:placeholder:text-cream-muted/60 focus:outline-none focus:border-brass"
            />
          </div>

          <div>
            <label
              htmlFor="modal-restaurant-slug"
              className="block text-xs font-semibold text-ink dark:text-cream mb-1"
            >
              Restaurant Slug *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-muted dark:text-cream-muted">
                <Globe className="w-3.5 h-3.5" />
              </div>
              <input
                id="modal-restaurant-slug"
                type="text"
                required
                placeholder="bella-vista-kitchen"
                value={slug}
                onChange={handleSlugChange}
                disabled={loading}
                className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle text-sm font-mono text-ink dark:text-cream placeholder:text-ink-muted dark:placeholder:text-cream-muted/60 focus:outline-none focus:border-brass"
              />
            </div>
            <p className="text-[11px] text-ink-muted dark:text-cream-muted mt-1">
              Used for your restaurant handle: letters, numbers, and dashes.
            </p>
          </div>

          <div className="bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border rounded-2xl p-3 text-[11px] text-ink-muted dark:text-cream-muted">
            <p>
              Your menu remains unpublished initially so you can add categories, dishes, and 3D models before sharing your table QR codes with guests.
            </p>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !name.trim() || !slug.trim()}
              className="min-h-[44px] px-5 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 shadow-xs"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Create Restaurant</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
