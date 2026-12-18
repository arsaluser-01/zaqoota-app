export async function copyOwnerMenuLink(url: string, fallback: Pick<HTMLInputElement, 'value' | 'isConnected' | 'focus' | 'select'> | null) {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    if (fallback?.isConnected && fallback.value === url) {
      fallback.focus();
      fallback.select();
    }
    return false;
  }
}
