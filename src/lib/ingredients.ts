/** Display existing entries without guessing whether commas separate ingredients. */
export function ingredientEntries(value: string[] | string | null | undefined): string[] {
  const entries = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\r\n|\r|\n/) : [];
  return entries.filter((entry): entry is string => typeof entry === 'string')
    .map(entry => entry.trim()).filter(Boolean);
}
