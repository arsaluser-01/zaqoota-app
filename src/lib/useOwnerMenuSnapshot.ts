import { useCallback, useEffect, useLayoutEffect, useRef, useState, type SetStateAction } from 'react';
import type { OwnerCategory, OwnerMenuItem } from '../types/owner';
import { fetchOwnerCategories, fetchOwnerMenuItems } from './ownerApi';

type Scope = { restaurantId: string };
type Snapshot = { scope: Scope } & (
  | { status: 'loading' | 'error' }
  | { status: 'ready'; categories: OwnerCategory[]; menuItems: OwnerMenuItem[] }
);

const emptyCategories: OwnerCategory[] = [];
const emptyMenuItems: OwnerMenuItem[] = [];

/** Keep the complete menu snapshot and any local edits scoped to the selected restaurant. */
export function useOwnerMenuSnapshot(restaurantId: string) {
  const scopeRef = useRef<Scope | undefined>(undefined)
  const latestRequest = useRef(0);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [refreshScope, setRefreshScope] = useState<Scope>();
  const current = snapshot?.scope === scopeRef.current && snapshot?.scope.restaurantId === restaurantId ? snapshot : undefined;
  const ready = current?.status === 'ready' ? current : undefined;

  useLayoutEffect(() => {
    const scope = { restaurantId };
    scopeRef.current = scope;
    return () => { if (scopeRef.current === scope) scopeRef.current = undefined; };
  }, [restaurantId]);

  const load = useCallback(async (target: string) => {
    const scope = scopeRef.current;
    if (!target || scope?.restaurantId !== target) return;
    const request = ++latestRequest.current;
    const isCurrent = () => scopeRef.current === scope && request === latestRequest.current;
    setRefreshScope(scope);
    setSnapshot(previous => previous?.scope === scope && previous.status === 'ready'
      ? previous : { scope, status: 'loading' });
    try {
      const [categories, dishes] = await Promise.all([fetchOwnerCategories(target), fetchOwnerMenuItems(target)]);
      if (!isCurrent()) return;
      if (categories.error || dishes.error) {
        setSnapshot({ scope, status: 'error' });
        return;
      }
      setSnapshot({ scope, status: 'ready', categories: categories.data, menuItems: dishes.data });
    } catch {
      if (isCurrent()) setSnapshot({ scope, status: 'error' });
    } finally {
      if (isCurrent()) setRefreshScope(undefined);
    }
  }, []);

  useEffect(() => { if (restaurantId) void load(restaurantId); }, [restaurantId, load]);

  return {
    status: current?.status ?? 'loading',
    refreshing: Boolean(ready && refreshScope === ready.scope),
    categories: ready?.categories ?? emptyCategories,
    menuItems: ready?.menuItems ?? emptyMenuItems,
    load,
    setCategories(update: SetStateAction<OwnerCategory[]>) {
      const scope = ready?.scope;
      setSnapshot(previous => previous?.status === 'ready' && previous.scope === scope && scopeRef.current === scope
        ? { ...previous, categories: typeof update === 'function' ? update(previous.categories) : update } : previous);
    },
    setMenuItems(update: SetStateAction<OwnerMenuItem[]>) {
      const scope = ready?.scope;
      setSnapshot(previous => previous?.status === 'ready' && previous.scope === scope && scopeRef.current === scope
        ? { ...previous, menuItems: typeof update === 'function' ? update(previous.menuItems) : update } : previous);
    },
  };
}
