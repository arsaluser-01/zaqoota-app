import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DishDetails } from '../../src/components/DishDetails';
import { DishDetailsModal } from '../../src/components/DishDetailsModal';
import { fixture, changed, SimulatedViewer, simulateDialogReturn } from './ar-permission-boundaries';
import '../../src/index.css';

if (!customElements.get('model-viewer')) customElements.define('model-viewer', SimulatedViewer);
Object.defineProperty(navigator, 'xr', { configurable: true, value: { isSessionSupported: async () => true } });
function Harness() {
  const [, render] = useState(0);
  const [dish, setDish] = useState(1);
  const modal = new URLSearchParams(location.search).get('modal') === '1';
  useEffect(() => { const update = () => render(n => n + 1); window.addEventListener('fixture-change', update); return () => window.removeEventListener('fixture-change', update); }, []);
  const details = <DishDetails key={dish} code="isolated-fixture" tableId={null} item={{ id: 'synthetic-'+dish, category_id: 'test', name: 'Synthetic dish '+dish, description: 'Details remain usable during permission recovery.', price: 100, poster_path: 'synthetic', glb_path: 'synthetic.glb', usdz_path: null }} onClose={() => {}} />;
  return <main className="max-w-3xl mx-auto p-4">
    <h1>Isolated AR recovery fixture</h1>
    <p>No backend, actual camera, physical placement or phone permission test. Controls below simulate device outcomes.</p>
    <label>Next device outcome <select value={fixture.outcome} onChange={e => { fixture.outcome = e.target.value as typeof fixture.outcome; changed(); }}>
      <option value="deny">Permission denied</option><option value="grant">Permission granted</option><option value="policy">Browser policy blocked</option>
      <option value="deny-after-return">Deny after permission-dialog return</option>
      <option value="generic">Generic failure</option><option value="pending">Delayed denial</option>
      <option value="hang">No device response</option>
    </select></label>
    <button onClick={() => document.querySelector('model-viewer')?.dispatchEvent(new CustomEvent('ar-status', { detail: { status: 'not-presenting' } }))}>Simulate AR exit</button>
    <button onClick={simulateDialogReturn}>Simulate permission-dialog return</button>
    <button onClick={() => setDish(n => n + 1)}>Open another synthetic dish</button>
    <p role="status">Attempts: {fixture.attempts} · Failures: {fixture.failures} · Starts: {fixture.starts}</p>
    {modal ? <DishDetailsModal onClose={() => {}}>{details}</DishDetailsModal> : details}
  </main>;
}
createRoot(document.getElementById('root')!).render(<Harness />);
