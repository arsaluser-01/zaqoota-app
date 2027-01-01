import React, { useState } from 'react';
import { OwnerCategory } from '../../types/owner';
import { X, AlertTriangle, Trash2 } from 'lucide-react';

interface DeleteCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  category: OwnerCategory | null;
  dishCount: number;
  onConfirmDelete: () => Promise<{ success: boolean; error?: string }>;
}

export const DeleteCategoryModal: React.FC<DeleteCategoryModalProps> = ({
  isOpen,
  onClose,
  category,
  dishCount,
  onConfirmDelete,
}) => {
  const [deleting, setDeleting] = useState(false);
  const [confirmAcknowledge, setConfirmAcknowledge] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  React.useEffect(() => {
    setConfirmAcknowledge(false);
    setErrorMessage(null);
  }, [category, isOpen]);

  if (!isOpen || !category) return null;

  const handleDelete = async () => {
    if (deleting) return;
    if (dishCount > 0 && !confirmAcknowledge) {
      setErrorMessage('Please confirm that you understand this category contains dishes.');
      return;
    }

    setDeleting(true);
    setErrorMessage(null);

    const res = await onConfirmDelete();
    setDeleting(false);

    if (res.success) {
      onClose();
    } else {
      setErrorMessage(res.error || 'Failed to delete category.');
    }
  };

  const isDeleteDisabled = deleting || (dishCount > 0 && !confirmAcknowledge);

  return (
    <div className="fixed inset-0 z-50 bg-night-base/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div className="animate-scale-up bg-paper-card dark:bg-night-panel text-ink dark:text-cream w-full max-w-md rounded-3xl border border-paper-border dark:border-night-border shadow-xl overflow-hidden my-8 p-6 space-y-4 transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-paper-border dark:border-night-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Trash2 className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-ink dark:text-cream font-heading">
              Delete Category
            </h2>
          </div>
          <button
            onClick={onClose}
            disabled={deleting}
            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMessage && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3 text-xs text-rose-700 dark:text-rose-400">
            {errorMessage}
          </div>
        )}

        {/* Warning if category contains dishes */}
        {dishCount > 0 ? (
          <div className="space-y-3">
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Category Contains {dishCount} Dish{dishCount > 1 ? 'es' : ''}</span>
              </div>
              <p className="text-xs text-ink dark:text-cream leading-relaxed">
                Deleting &ldquo;<span className="font-semibold">{category.name}</span>&rdquo; will affect the {dishCount} dish{dishCount > 1 ? 'es' : ''} categorized under it.
              </p>
            </div>

            <label className="flex items-start gap-3 p-3 bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border rounded-2xl cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmAcknowledge}
                onChange={(e) => setConfirmAcknowledge(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-olive-deep dark:text-brass accent-olive-deep dark:accent-brass cursor-pointer"
              />
              <span className="text-xs text-ink dark:text-cream font-medium leading-tight">
                I understand this category contains {dishCount} dish{dishCount > 1 ? 'es' : ''} and confirm I want to delete it.
              </span>
            </label>
          </div>
        ) : (
          <p className="text-xs text-ink-muted dark:text-cream-muted leading-relaxed">
            Are you sure you want to delete the category &ldquo;<strong className="text-ink dark:text-cream">{category.name}</strong>&rdquo;? This category has no dishes.
          </p>
        )}

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl text-xs font-semibold text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle cursor-pointer order-2 sm:order-1"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleteDisabled}
            className="w-full sm:w-auto min-h-[44px] px-5 bg-rose-600 hover:bg-rose-700 text-paper-card text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed order-1 sm:order-2 shadow-xs"
          >
            {deleting ? (
              <div className="w-4 h-4 border-2 border-paper-card border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Category</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
