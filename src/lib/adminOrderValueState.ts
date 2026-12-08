import type { OrderValueDays, OrderValueReport } from './adminOrderValue';

type Request = { days: OrderValueDays; id: number };
type Snapshot = { days: OrderValueDays; report: OrderValueReport };
type State = {
  phase: 'idle' | 'loading' | 'ready' | 'error' | 'denied';
  request: Request | null;
  snapshot: Snapshot | null;
};
type Event =
  | { type: 'load'; days: OrderValueDays }
  | { type: 'success'; id: number; report: OrderValueReport }
  | { type: 'failure' | 'denied'; id: number };

export const initialOrderValue: State = { phase:'idle', request:null, snapshot:null };

export function updateOrderValue(state: State, event: Event): State {
  if (event.type === 'load') {
    if (state.phase === 'loading' && state.request?.days === event.days) return state;
    return { ...state, phase:'loading', request:{ days:event.days, id:(state.request?.id ?? 0)+1 } };
  }
  if (!state.request || state.phase !== 'loading' || state.request.id !== event.id) return state;
  if (event.type === 'success') return {
    ...state, phase:'ready', snapshot:{ days:state.request.days, report:event.report },
  };
  if (event.type === 'denied') return { ...state, phase:'denied', snapshot:null };
  return { ...state, phase:'error' };
}

export function visibleOrderValue(state: State) {
  if (!state.snapshot || state.snapshot.days !== state.request?.days) return null;
  return state.snapshot.report;
}
