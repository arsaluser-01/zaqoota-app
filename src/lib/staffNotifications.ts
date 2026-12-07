export type StaffNotificationPermission = 'unsupported' | 'default' | 'granted' | 'denied';

export function getStaffNotificationPermission(): StaffNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return window.Notification.permission;
}

export async function requestStaffNotificationPermission(): Promise<StaffNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (window.Notification.permission !== 'default') return window.Notification.permission;
  try {
    return await window.Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function showStaffNotification(title: string, body: string, tag: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window) || window.Notification.permission !== 'granted') return false;
  try {
    const notification = new window.Notification(title, { body, tag, silent: true });
    notification.onclick = () => window.focus();
    return true;
  } catch {
    // Some mobile browsers only support notifications from an installed PWA.
    return false;
  }
}

/** A local device check only. Never creates a diner request or asks for OS permission. */
export function sendStaffBrowserAlertTest(): { permission: StaffNotificationPermission; result: 'unavailable' | 'requested' | 'failed' } {
  const permission = getStaffNotificationPermission();
  if (permission !== 'granted') return { permission, result: 'unavailable' };
  const requested = showStaffNotification(
    'FoodLantern browser alert test',
    'This is a test from the open staff page. No guest request was created.',
    'foodlantern-staff-browser-test',
  );
  return { permission, result: requested ? 'requested' : 'failed' };
}

const urgencyRank: Readonly<Record<string, number>> = { normal: 0, reminder: 1, overdue: 2, critical: 3 };

/** The initial snapshot sets a baseline. New requests are not also escalations. */
export function classifyStaffQueueAlerts<T extends { id: string; status: string }>(
  active: readonly T[], previous: ReadonlyMap<string, string> | undefined, next: ReadonlyMap<string, string>,
): { newRequests: T[]; escalatedRequests: T[] } {
  const newRequests: T[] = [];
  const escalatedRequests: T[] = [];
  if (previous) for (const row of active) {
    if (row.status === 'completed') continue;
    const oldUrgency = previous.get(row.id);
    if (oldUrgency === undefined) {
      if (row.status === 'pending') newRequests.push(row);
    } else if ((urgencyRank[next.get(row.id) ?? 'normal'] ?? 0) > (urgencyRank[oldUrgency] ?? 0)) {
      escalatedRequests.push(row);
    }
  }
  return { newRequests, escalatedRequests };
}
