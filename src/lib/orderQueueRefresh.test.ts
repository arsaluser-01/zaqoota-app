import { expect, it } from 'vitest';
import { createOrderQueueRefreshGate } from './orderQueueRefresh';

it('discards a delayed refresh once a newer response was applied', () => {
  const gate = createOrderQueueRefreshGate();
  const older = gate.begin();
  const newer = gate.begin();
  expect(newer()).toBe(true);
  expect(older()).toBe(false);
  expect(newer()).toBe(false);
});

it('can show an earlier response while a newer one is still pending', () => {
  const gate = createOrderQueueRefreshGate();
  const older = gate.begin();
  const newer = gate.begin();
  expect(older()).toBe(true);
  expect(newer()).toBe(true);
});

it('discards pending refreshes from an effect that was cleaned up', () => {
  const gate = createOrderQueueRefreshGate();
  const oldEffect = gate.begin();
  gate.invalidate();
  const newEffect = gate.begin();
  expect(oldEffect()).toBe(false);
  expect(newEffect()).toBe(true);
});
