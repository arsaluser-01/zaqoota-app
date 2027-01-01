import React, { useState, useEffect } from 'react';
import { OwnerCategory } from '../../types/owner';
import { X, Layers, AlertCircle, ArrowRight } from 'lucide-react';

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCategory: OwnerCategory | null;
  onSave: (name: string, nameUr: string) => Promise<{ success: boolean; error?: string }>;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  isOpen,
  onClose,
  initialCategory,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setNameUr(initialCategory?.name_ur ?? '');
    if (initialCategory) {
      setName(initialCategory.name);
    } else {
      setName('');
    }
    setErrorMessage(null);
  }, [initialCategory, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMessage('Please enter a category name.');
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    const res = await onSave(cleanName, nameUr);
    setSaving(false);

    if (res.success) {
      onClose();
    } else {
      setErrorMessage(res.error || 'Failed to save category.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-night-base/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div className="animate-scale-up bg-paper-card dark:bg-night-panel text-ink dark:text-cream w-full max-w-md rounded-3xl border border-paper-border dark:border-night-border shadow-xl overflow-hidden my-8 transition-colors">
        <div className="px-6 py-4 border-b border-paper-border dark:border-night-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base flex items-center justify-center">
              <Layers className="w-4 h-4 text-brass dark:text-night-base" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink dark:text-cream font-heading">
                {initialCategory ? 'Rename Category' : 'Add Category'}
              </h2>
              <p className="text-[11px] text-ink-muted dark:text-cream-muted">
                {initialCategory
                  ? 'Update the name of this menu section'
                  : 'Create a new section for your dishes'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={saving}
            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="category-name-input"
              className="block text-xs font-semibold text-ink dark:text-cream mb-1"
            >
              Category Name *
            </label>
            <input
              id="category-name-input"
              type="text"
              required
              disabled={saving}
              placeholder="e.g. Starters, Main Courses, Desserts"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-paper-border dark:border-night-border bg-paper-base dark:bg-night-subtle text-sm text-ink dark:text-cream placeholder:text-ink-muted dark:placeholder:text-cream-muted/60 focus:outline-none focus:border-brass"
            />
          </div>

          <label className="block space-y-1 text-xs font-semibold" htmlFor="category-name-ur">
            <span>Urdu category name (optional)</span>
            <input
              id="category-name-ur"
              lang="ur"
              dir="rtl"
              maxLength={120}
              disabled={saving}
              value={nameUr}
              onChange={(event) => setNameUr(event.target.value)}
              className="block w-full min-h-[44px] rounded-xl border border-paper-border bg-transparent px-3 py-2 text-sm dark:border-night-border"
            />
          </label>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="min-h-[44px] px-5 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 shadow-xs"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>{initialCategory ? 'Save Changes' : 'Create Category'}</span>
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
