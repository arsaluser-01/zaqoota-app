import { parseRoute } from './routes';

type MenuEntryResult =
  | { code: string; table?: string }
  | { error: string };

export function resolveMenuEntry(input: string, tableInput: string, origin: string): MenuEntryResult {
  const value = input.trim();
  const manualTable = tableInput.trim() || undefined;

  if (!value) return { error: 'Enter a restaurant code or paste a menu link.' };
  if (!/[\\/?#:]/.test(value)) return { code: value, table: manualTable };

  // Read a copied menu link locally. Do not open it, fetch it, or carry
  // a table number from a different deployment into this one.
  if (value.startsWith('/m/') || /^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value, origin);
      if (url.origin !== origin) {
        return { error: 'This link is for another site. Open the original link in your browser, or enter a restaurant code for this site.' };
      }
      const route = parseRoute(url.pathname, url.search);
      if (route.invalidTable) return { error: 'This QR link lists different tables. Scan the code at your own table again.' };
      if (!url.username && !url.password && route.type === 'menu' && !/[\\/?#:]/.test(route.code)) {
        const linkedTable = route.tableId?.trim() || undefined;
        if (linkedTable && manualTable && linkedTable !== manualTable) {
          return { error: 'The link and the table field show different tables. Check your table and clear or correct the table field.' };
        }
        return { code: route.code, table: linkedTable ?? manualTable };
      }
    } catch {
      // Leave the entered values visible so they can be corrected.
    }
  }
  return { error: 'That isn’t a restaurant code or a menu link. Check the code or scan the QR again.' };
}
