const memoryTokens = new Map<string, string>();
const contextKey = (code:string,table:string) => `${encodeURIComponent(code)}:${encodeURIComponent(table)}`;
// One phone orders per table, so a second scan or a new tab must still be the same phone.
const lifetimeMs = 12 * 60 * 60 * 1000;
const uuid = () => {
  if (!globalThis.crypto?.randomUUID) throw new Error('Secure order tokens are unavailable in this browser.');
  return globalThis.crypto.randomUUID();
};

/** Read existing proof only; opening feedback is never an order connection. */
export function getExistingTableOrderAccessToken(code: string, table: string): string | null {
  const context=contextKey(code,table);
  try {
    const saved = JSON.parse(localStorage.getItem(`zaqoota.order.access:${context}`) || 'null');
    if (typeof saved?.token === 'string' && Date.now() - saved.usedAt < lifetimeMs) return saved.token;
  } catch { /* Blocked or unreadable storage: this open page still has its own copy. */ }
  return memoryTokens.get(context) ?? null;
}

export function orderAccessToken(code: string, table: string): string {
  const context = contextKey(code, table);
  const token = getExistingTableOrderAccessToken(code, table) ?? uuid();
  memoryTokens.set(context, token);
  // Renewed on use, so a long visit never loses its table.
  try { localStorage.setItem(`zaqoota.order.access:${context}`, JSON.stringify({ token, usedAt: Date.now() })); }
  catch { /* Keep the live page working when its storage cannot be written. */ }
  return token;
}
