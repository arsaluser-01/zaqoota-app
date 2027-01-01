import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { readOperatorMenuDiagnostics, type OperatorMenuDiagnostics } from '../../lib/operator';
import { pakistanDateTime } from '../../lib/pakistanTime';

export default function AdminMenuDiagnostics({ restaurant, onAccessLost }: {
  restaurant: string;
  onAccessLost: () => void;
}) {
  const [request, setRequest] = useState(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [data, setData] = useState<OperatorMenuDiagnostics | null>(null);

  useEffect(() => {
    if (!request || !supabase) return;
    let current = true;
    void readOperatorMenuDiagnostics(supabase, restaurant).then((result) => {
      if (!current) return;
      setData(result);
      setStatus('ready');
    }).catch((e) => {
      if (!current) return;
      setStatus('error');
      if (['42501', 'PGRST301', 'PGRST302', 'PGRST303'].includes(e?.code))
        onAccessLost();
    });
    return () => { current = false; };
  }, [request, restaurant, onAccessLost]);

  function check() {
    setData(null);
    setStatus('loading');
    setRequest((n) => n + 1);
  }

  return (
    <section className="rounded-2xl border border-paper-border bg-white p-5 dark:border-night-border dark:bg-night-panel" aria-labelledby="admin-menu-diagnostics">
      <h3 id="admin-menu-diagnostics" className="font-bold">Menu, QR and import diagnostics</h3>
      <p className="mt-2 text-sm">Check this restaurant’s setup without changing its menu or table service.</p>
      <button type="button" className="min-h-11 underline" onClick={check} disabled={status === 'loading'}>
        {status === 'error' ? 'Retry menu diagnostics' : status === 'ready' ? 'Refresh menu diagnostics' : 'Check menu diagnostics'}
      </button>
      {status === 'loading' && <p role="status">Checking menu setup…</p>}
      {status === 'error' && <p role="alert">Diagnostics unavailable. Basic restaurant information is still available.</p>}
      {data && (
        <>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Menu publication', data.published ? 'Published' : 'Draft'],
              ['Table service', data.table_service_configured === null ? 'Not configured' : data.table_service_configured ? 'Enabled' : 'Off'],
              ['Tables configured for service', data.configured_service_tables],
              ['Available menu items', data.active_menu_items],
              ['Saved menu import runs', data.saved_menu_imports],
              ['Available items without a configured photo', data.items_without_configured_photo ?? 'Unavailable'],
              ['Available items using their original name in Urdu', data.items_using_original_name_in_urdu ?? 'Unavailable'],
            ].map(([label, value]) => (
              <div key={label}><dt className="opacity-70">{label}</dt><dd className="font-semibold">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-xs">Checked {pakistanDateTime(data.checked_at)} PKT. Counts reflect stored setup, not QR scans or device delivery. Saved imports do not measure extraction success. Photo checks look for a stored poster or gallery reference, not whether a file loads. Urdu fallback is allowed and is not a translation quality check.</p>
        </>
      )}
    </section>
  );
}
