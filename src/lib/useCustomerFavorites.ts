import { useEffect, useRef, useState } from 'react';
import { readCustomerFavorites, writeCustomerFavorite } from './customerAccounts';
import { getCustomerFavorites, toggleCustomerFavorite } from './customerFavorites';

type Snapshot = { key: string; items: string[]; status: 'loading' | 'ready' | 'failed'; message: string };

export function useCustomerFavorites(code: string, accountId: string | null) {
  const key = JSON.stringify([code, accountId]);
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState<Snapshot>(() => ({
    key, items: accountId ? [] : getCustomerFavorites(code), status: accountId ? 'loading' : 'ready', message: '',
  }));
  const generation = useRef(0);
  const pending = useRef(new Set<string>());
  const scope = useRef(key);
  scope.current = key;
  const current: Snapshot = snapshot.key === key
    ? snapshot : { key, items: [], status: 'loading', message: '' };

  useEffect(() => {
    const ticket = ++generation.current;
    pending.current.clear();
    const settle = (next: Snapshot) => {
      if (ticket === generation.current && scope.current === key) setSnapshot(next);
    };
    if (!accountId || !code) {
      settle({ key, items: !accountId ? getCustomerFavorites(code) : [], status: 'ready', message: '' });
    } else {
      settle({ key, items: [], status: 'loading', message: '' });
      const unavailable = () => settle({ key, items: [], status: 'failed', message: 'Could not load account favorites. Tap a favorite to try again.' });
      void readCustomerFavorites(code, accountId).then(items => {
        if (items) settle({ key, items, status: 'ready', message: '' });
        else unavailable();
      }).catch(unavailable);
    }
    return () => { generation.current++; };
  }, [accountId, code, key, revision]);

  function toggle(dishId: string | number) {
    if (!code) return;
    if (!accountId) {
      setSnapshot({ key, items: toggleCustomerFavorite(code, dishId), status: 'ready', message: '' });
      return;
    }
    if (current.status === 'failed') { setRevision(i => i + 1); return; }
    if (current.status !== 'ready') return;
    const id = String(dishId);
    if (pending.current.has(id)) return;
    const saved = !current.items.includes(id);
    const ticket = generation.current;
    pending.current.add(id);
    const stillCurrent = () => generation.current === ticket && scope.current === key;
    const update = (transform: (previous: Snapshot) => Snapshot) => {
      if (stillCurrent()) setSnapshot(previous => previous.key === key ? transform(previous) : previous);
    };
    void writeCustomerFavorite(code, id, saved, accountId).then(() => {
      update(previous => ({
        ...previous, items: saved ? [...new Set([...previous.items, id])] : previous.items.filter(item => item !== id),
        message: '',
      }));
    }).catch(() => {
      update(previous => ({ ...previous, message: 'Account favorite was not confirmed. Try again.' }));
    }).finally(() => {
      if (stillCurrent()) pending.current.delete(id);
    });
  }

  return { favorites: current.items, message: current.message, toggle };
}
