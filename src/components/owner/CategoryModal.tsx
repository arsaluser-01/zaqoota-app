import React, { useState, useEffect } from 'react';
import { OwnerCategory } from '../../types/owner';
import { X, Layers, AlertCircle, ArrowRight } from 'lucide-react';

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCategory: OwnerCategory | null;
  onSave: (name: string) => Promise<{ success: boolean; error?: string }>;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  isOpen,
  onClose,
  initialCategory,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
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

    const res = await onSave(cleanName);
    setSaving(false);

    if (res.success) {
      onClose();
    } else {
      setErrorMessage(res.error || 'Failed to save category.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1C2526]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#FFFFFF] w-full max-w-md rounded-3xl border border-[#E3E6E3] shadow-xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-[#E3E6E3] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#1C2526] text-[#FFFFFF] flex items-center justify-center">
              <Layers className="w-4 h-4 text-[#C8372D]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C2526] font-heading">
                {initialCategory ? 'Rename Category' : 'Add Category'}
              </h2>
              <p className="text-[11px] text-[#6B7678]">
                {initialCategory
                  ? 'Update the name of this menu section'
                  : 'Create a new section for your dishes'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={saving}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B7678] hover:bg-[#F6F7F5] cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="bg-[#C8372D]/10 border border-[#C8372D]/30 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-[#C8372D]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="category-name-input"
              className="block text-xs font-semibold text-[#1C2526] mb-1"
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
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E6E3] bg-[#F6F7F5] text-sm text-[#1C2526] placeholder-[#6B7678] focus:outline-none focus:border-[#1C2526]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#6B7678] hover:bg-[#F6F7F5] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="min-h-[44px] px-5 bg-[#C8372D] hover:bg-[#B22E25] text-[#FFFFFF] text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 shadow-xs"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-[#FFFFFF] border-t-transparent rounded-full animate-spin" />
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
