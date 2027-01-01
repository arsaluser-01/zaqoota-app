import { useEffect, useState, type FormEvent } from 'react';
import { CheckoutMethodPicker } from '../WhatsAppCheckout';
import { fetchOwnerOrdering, saveOwnerOrdering } from '../../lib/orderingApi';
import { defaultOrdering, formatOrderMessage, getActiveOrdering, normalizePakistaniMobile, orderingModes, type OrderingMode } from '../../lib/whatsappOrder';
import type { OwnerRestaurant } from '../../types/owner';

const previewItems = [{ id: 'preview', name: 'Sample dish', quantity: 2, price: 450, currency: 'PKR', poster_path: null }];

export function OwnerOrderingSection({ restaurant }: { restaurant: OwnerRestaurant }) {
  const [settings, setSettings] = useState(defaultOrdering);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewMode, setPreviewMode] = useState<OrderingMode | null>(null);
  const [message, setMessage] = useState('');
  const [reload, setReload] = useState(0);
  const ordering = getActiveOrdering(settings);
  const selectedPreviewMode = previewMode && ordering?.modes.includes(previewMode) ? previewMode : ordering?.modes[0];

  useEffect(() => {
    let active = true;
    void fetchOwnerOrdering(restaurant.id).then(data => {
      if (!active) return;
      setSettings(data);
      setLoaded(true);
    }).catch(() => {
      if (active) setMessage('Could not load ordering settings.');
    });
    return () => { active = false; };
  }, [restaurant.id, reload]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    const phone = settings.phone?.trim() ? normalizePakistaniMobile(settings.phone) : null;
    if ((settings.enabled || settings.phone?.trim()) && !phone) {
      setMessage('Enter a Pakistani mobile number, such as 0300 1234567.');
      return;
    }
    if (settings.enabled && !settings.modes.length) {
      setMessage('Select at least one order type.');
      return;
    }
    const update = { ...settings, phone };
    setSaving(true);
    try {
      await saveOwnerOrdering(restaurant.id, update);
      setSettings(update);
      setMessage('Ordering settings saved.');
    } catch {
      setMessage('Could not save ordering settings.');
    } finally {
      setSaving(false);
    }
  }

  function toggleMode(mode: OrderingMode) {
    setSettings(previous => ({
      ...previous,
      modes: previous.modes.includes(mode) ? previous.modes.filter(option => option !== mode) : [...previous.modes, mode],
    }));
  }

  return (
    <section className="space-y-4 rounded-3xl border border-paper-border bg-white p-4 sm:p-6 dark:border-night-border dark:bg-night-panel">
      <h2 className="text-xl font-bold">WhatsApp ordering</h2>
      <p className="text-sm">Customers review their cart and send the message from WhatsApp. Your restaurant confirms orders in the chat.</p>
      {message && <p role="status" className="text-sm">{message}</p>}
      {!loaded && (message
        ? <button type="button" className="min-h-11 underline" onClick={() => { setMessage(''); setReload(reload + 1); }}>Retry loading settings</button>
        : <p role="status" className="text-sm">Loading ordering settings…</p>)}
      {loaded && (
        <form className="space-y-4" onSubmit={event => void save(event)}>
          <fieldset className="space-y-3" disabled={saving}>
            <legend className="sr-only">Ordering preferences</legend>
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
              <input type="checkbox" checked={settings.enabled} onChange={event => setSettings({ ...settings, enabled: event.target.checked })} />
              Enable WhatsApp ordering
            </label>
            <label className="block max-w-sm space-y-1 text-sm font-semibold">
              <span>Business WhatsApp mobile number</span>
              <input type="tel" autoComplete="tel" placeholder="0300 1234567" maxLength={30}
                value={settings.phone ?? ''} onChange={event => setSettings({ ...settings, phone: event.target.value })}
                className="min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3" />
            </label>
            <fieldset>
              <legend className="text-sm font-semibold">Order types offered</legend>
              <div className="flex flex-wrap gap-x-4">
                {Object.entries(orderingModes).map(([mode, label]) => (
                  <label key={mode} className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" checked={settings.modes.includes(mode as OrderingMode)}
                      onChange={() => toggleMode(mode as OrderingMode)} />{label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="min-h-11 rounded-xl bg-olive-deep px-4 text-sm font-bold text-white dark:bg-brass dark:text-night-base">
                {saving ? 'Saving…' : 'Save ordering settings'}
              </button>
              {ordering && <button type="button" aria-expanded={preview} className="min-h-11 rounded-xl border border-current/25 px-4 text-sm font-semibold"
                onClick={() => setPreview(!preview)}>{preview ? 'Hide preview' : 'Preview customer checkout'}</button>}
            </div>
          </fieldset>
        </form>
      )}
      {preview && ordering && (
        <div className="max-w-md space-y-2">

          <p className="text-sm font-semibold">Customer message preview</p>
          <p className="text-xs">This uses sample details. It cannot open WhatsApp or submit an order.</p>
          {selectedPreviewMode && <>
            <CheckoutMethodPicker modes={ordering.modes} mode={selectedPreviewMode} table={null}
              disabled={false} onChange={setPreviewMode} />
            <pre className="whitespace-pre-wrap break-words rounded-xl border border-current/20 p-3 text-sm font-sans">
              {formatOrderMessage({ restaurant:restaurant.name, mode:selectedPreviewMode, table:null, items:previewItems, instructions:'',
                details:{ customerName:'Sample customer', contact:'0300 0000000', address:'Sample delivery address' } })}
            </pre>
          </>}
        </div>
      )}
    </section>
  );
}
