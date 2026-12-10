const memoryTokens = new Map<string, string>();
const contextKey = (code:string,table:string) => `${encodeURIComponent(code)}:${encodeURIComponent(table)}`;
const uuid = () => {
  if (!globalThis.crypto?.randomUUID) throw new Error('Secure order tokens are unavailable in this browser.');
  return globalThis.crypto.randomUUID();
};

/** Read existing proof only; opening feedback is never an order connection. */
export function getExistingTableOrderAccessToken(code: string, table: string): string | null {
  const context=contextKey(code,table);
  try { return sessionStorage.getItem(`zaqoota.order.access:${context}`) || memoryTokens.get(context) || null; }
  catch { return memoryTokens.get(context) || null; }
}

export function orderAccessToken(code: string, table: string): string {
  const context = contextKey(code, table);
  const storageKey = `zaqoota.order.access:${context}`;
  try {
    const existing = sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const token = memoryTokens.get(context) ?? uuid();
    sessionStorage.setItem(storageKey, token);
    memoryTokens.set(context, token);
    return token;
  } catch {
    const token = memoryTokens.get(context) ?? uuid();
    memoryTokens.set(context, token);
    return token;
  }
}

