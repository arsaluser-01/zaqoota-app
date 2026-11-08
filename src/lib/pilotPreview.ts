export interface PilotPreview { original: string; candidate: string; expiresAt: number; name: string }
/** An asset-scoped temporary capability, never a service key or arbitrary external model URL. */
export function readPilotPreview(hash: string, base: string, now = Date.now()): PilotPreview | null {
  try {
    const value = JSON.parse(new URLSearchParams(hash.replace(/^#/, '')).get('preview') || 'null');
    const valid = (raw: unknown) => {
      if (typeof raw !== 'string') return false;
      const url = new URL(raw);
      return url.origin === new URL(base).origin && url.pathname.startsWith('/storage/v1/object/sign/models/') &&
        url.pathname.toLowerCase().endsWith('.glb') && !!url.searchParams.get('token') && !url.username && !url.password;
    };
    if (!valid(value.original) || !valid(value.candidate) || !Number.isFinite(value.expiresAt) ||
      value.expiresAt <= now || value.expiresAt > now + 960000 || typeof value.name !== 'string') return null;
    return { ...value, name: value.name.slice(0, 100) };
  } catch { return null; }
}
