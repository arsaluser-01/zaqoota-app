import React, { useState, useEffect } from 'react';
import { buildPublicMenuUrl } from '../../lib/publicMenuUrl';
import { OwnerRestaurant } from '../../types/owner';
import { Globe, AlertTriangle, CheckCircle2, X } from 'lucide-react';

interface PublishStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurant: OwnerRestaurant | null;
  targetPublished: boolean;
  categoryCount: number;
  availableDishCount: number;
  onConfirm: () => Promise<{ success: boolean; error?: string }>;
}

export const PublishStatusModal: React.FC<PublishStatusModalProps> = ({
  isOpen,
  onClose,
  restaurant,
  targetPublished,
  categoryCount,
  availableDishCount,
  onConfirm,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen || !restaurant) return null;

  const publicUrl = buildPublicMenuUrl(restaurant.public_code);

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    const result = await onConfirm();
    setSubmitting(false);

    if (result.success) {
      onClose();
    } else if (result.error) {
      setErrorMsg(result.error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-night-base/60 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-modal-title"
    >
      <div
        className="bg-paper-card dark:bg-night-panel text-ink dark:text-cream border border-paper-border dark:border-night-border rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl relative animate-scale-up transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={submitting}
          className="absolute top-4 right-4 p-2 text-ink-muted hover:text-ink dark:text-cream-muted dark:hover:text-cream hover:bg-paper-subtle dark:hover:bg-night-subtle rounded-xl transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center disabled:opacity-50"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-start gap-3.5 mb-4">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              targetPublished
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
            }`}
          >
            {targetPublished ? (
              <Globe className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </div>
          <div>
            <h3 id="publish-modal-title" className="text-lg font-bold text-ink dark:text-cream font-heading">
              {targetPublished ? 'Publish Menu to Customers?' : 'Unpublish Restaurant Menu?'}
            </h3>
            <p className="text-xs text-ink-muted dark:text-cream-muted mt-0.5">
              {restaurant.name}
            </p>
          </div>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="mb-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3 text-xs text-rose-700 dark:text-rose-400">
            <p className="font-semibold">Unable to change status</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        )}

        {/* Modal Body */}
        {targetPublished ? (
          <div className="space-y-3.5 text-xs text-ink-muted dark:text-cream-muted mb-6">
            <p className="leading-relaxed">
              Publishing will make your menu live for customers scanning your in-restaurant QR codes or visiting the public link.
            </p>

            <div className="bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted dark:text-cream-muted">Categories ready:</span>
                <span className="font-bold text-ink dark:text-cream flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {categoryCount} {categoryCount === 1 ? 'category' : 'categories'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted dark:text-cream-muted">Available dishes:</span>
                <span className="font-bold text-ink dark:text-cream flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {availableDishCount} {availableDishCount === 1 ? 'dish' : 'dishes'}
                </span>
              </div>
              <div className="pt-2 border-t border-paper-border dark:border-night-border flex flex-col gap-1">
                <span className="text-ink-muted dark:text-cream-muted text-[11px]">Customer Menu URL:</span>
                <span className="font-mono text-[11px] text-ink dark:text-cream break-all bg-paper-card dark:bg-night-panel p-2 rounded-lg border border-paper-border dark:border-night-border">
                  {publicUrl}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5 text-xs text-ink-muted dark:text-cream-muted mb-6">
            <p className="leading-relaxed">
              Unpublishing will switch your menu back to <strong className="text-ink dark:text-cream">Draft mode</strong>. Customers visiting <code className="bg-paper-base dark:bg-night-subtle px-1 py-0.5 rounded text-ink dark:text-cream">/m/{restaurant.public_code}</code> will not see the menu until you publish it again.
            </p>

            <div className="bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 rounded-2xl p-3.5 text-[11px] leading-relaxed">
              <strong>Your items are safe:</strong> All your categories, dishes, prices, and settings remain saved in your dashboard. You can continue editing and republish at any time.
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-paper-border dark:border-night-border">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-ink-muted hover:text-ink dark:text-cream-muted dark:hover:text-cream hover:bg-paper-subtle dark:hover:bg-night-subtle transition-colors cursor-pointer border border-paper-border dark:border-night-border sm:border-transparent flex items-center justify-center disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`min-h-[44px] px-5 rounded-xl text-xs font-bold text-paper-card transition-colors cursor-pointer shadow-xs flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed ${
              targetPublished
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] dark:text-night-base'
            }`}
          >
            {submitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>{targetPublished ? 'Publishing...' : 'Unpublishing...'}</span>
              </>
            ) : (
              <span>{targetPublished ? 'Confirm & Publish Menu' : 'Confirm & Unpublish'}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
