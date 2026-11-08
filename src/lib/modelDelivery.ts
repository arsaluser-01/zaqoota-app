export interface ModelUrls { glbUrl: string; usdzUrl: string | null; expiresAt: number }
export function modelUrlsAreFresh(urls: ModelUrls | null, now = Date.now()): boolean {
  return Boolean(urls && urls.expiresAt - now > 60000);
}
type FunctionClient = { functions: { invoke: (name: string, options: any) => Promise<{ data: any; error: any }> } };
export async function requestModelUrls(client: FunctionClient, base: string, code: string, itemId: string | number, signal?: AbortSignal): Promise<ModelUrls> {
  const { data, error } = await client.functions.invoke('public-model-urls', { body: { p_code: code, item_id: String(itemId) }, ...(signal ? { signal } : {}) });
  if (error || !data) throw new Error('Model access is temporarily unavailable. Try again or use the photos.');
  const valid = (value: unknown) => {
    if (typeof value !== 'string') return false;
    try {
      const url = new URL(value);
      return url.origin === new URL(base).origin && url.pathname.startsWith('/storage/v1/object/sign/models/') && !!url.searchParams.get('token');
    } catch { return false; }
  };
  if (!valid(data.glb_url) || (data.usdz_url !== null && !valid(data.usdz_url)) ||
    !Number.isFinite(data.expires_at) || data.expires_at <= Date.now() + 60000 || data.expires_at > Date.now() + 960000) {
    throw new Error('Model access could not be verified. Please try again.');
  }
  return { glbUrl: data.glb_url, usdzUrl: data.usdz_url, expiresAt: data.expires_at };
}
