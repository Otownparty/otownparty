export type VendorOption = { key: string; category: string; label: string; price: number; spots: number | null };
export type VendorSettings = { edition: string; options: VendorOption[]; counts: Record<string, number> };
export function validateVendorOption(option: VendorOption, booked: number): string | null {
  if (!Number.isInteger(option.price) || option.price < 1 || option.price > 20000000) return 'Price must be a whole naira amount between 1 and 20,000,000.';
  if (option.spots !== null && (!Number.isInteger(option.spots) || option.spots < 0 || option.spots > 10000)) return 'Total slots must be a whole number between 0 and 10,000.';
  if (option.spots !== null && option.spots < booked) return `Keep at least ${booked} slots for paid registrations.`;
  return null;
}
export const remainingVendorSlots = (option: VendorOption, booked: number) => option.spots === null ? null : Math.max(0, option.spots - booked);

export const vendorDraftMatchesEdition = (draftEdition: string, activeEdition: string | undefined) => draftEdition === activeEdition;
