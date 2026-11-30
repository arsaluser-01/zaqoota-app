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
