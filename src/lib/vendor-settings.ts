export type VendorOption = { key: string; category: string; label: string; price: number; spots: number | null };
export type VendorSettings = { edition: string; options: VendorOption[]; counts: Record<string, number> };
export function validateVendorOption(option: VendorOption, booked: number): string | null {
  if (!option.label.trim() || option.label.trim().length > 100) return 'Enter a category name (up to 100 characters).';
  if (!['Consumable', 'Non-Consumable'].includes(option.category)) return 'Choose a valid section.';
  if (!Number.isInteger(option.price) || option.price < 1 || option.price > 20000000) return 'Price must be a whole naira amount between 1 and 20,000,000.';
  if (option.spots !== null && (!Number.isInteger(option.spots) || option.spots < 0 || option.spots > 10000)) return 'Total slots must be a whole number between 0 and 10,000.';
  if (option.spots !== null && option.spots < booked) return `Keep at least ${booked} slots for paid registrations.`;
  return null;
}
export const remainingVendorSlots = (option: VendorOption, booked: number) => option.spots === null ? null : Math.max(0, option.spots - booked);

export const vendorDraftMatchesEdition = (draftEdition: string, activeEdition: string | undefined) => draftEdition === activeEdition;

export function validateVendorCategories(options: VendorOption[]): string | null {
  if (options.length > 200) return 'You can have up to 200 categories.';
  const names = new Set<string>();
  for (const option of options) {
    const name = `${option.category}:${option.label.trim().toLowerCase()}`;
    if (names.has(name)) return 'Category names must be unique within each section.';
    names.add(name);
  }
  return null;
}
export function newVendorCategory(category: string): VendorOption {
  return { key: `custom_${crypto.randomUUID().replace(/-/g, '_')}`, category, label: '', price: 0, spots: 1 };
}
