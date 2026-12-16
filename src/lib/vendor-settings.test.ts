import { describe, it, expect } from 'vitest';
import { validateVendorOption, remainingVendorSlots, vendorDraftMatchesEdition, validateVendorCategories, newVendorCategory, type VendorOption } from './vendor-settings';
const option: VendorOption = { key: 'food', label: 'Food', category: 'Consumable', price: 60000, spots: 3 };
describe('Vendor slots and prices', () => {
  it('creates independent categories in either section', () => {
    const food = newVendorCategory('Consumable');
    const goods = newVendorCategory('Non-Consumable');
    expect(food.key).not.toBe(goods.key);
    expect(food.category).toBe('Consumable');
    expect(goods.category).toBe('Non-Consumable');
    expect(validateVendorOption({ ...food, label: 'Juice', price: 25000, spots: 2 }, 0)).toBeNull();
    expect(validateVendorOption(food, 0)).toContain('category name');
  });
  it('requires unique names within each section', () => {
    expect(validateVendorCategories([option, { ...option, key: 'new', label: ' food ' }])).not.toBeNull();
    expect(validateVendorCategories([option, { ...option, key: 'new', category: 'Non-Consumable' }])).toBeNull();
  });

  it('never applies edits from one edition to another', () => {
    expect(vendorDraftMatchesEdition('Edition A', 'Edition A')).toBe(true);
    expect(vendorDraftMatchesEdition('Edition A', 'Edition B')).toBe(false);
    expect(vendorDraftMatchesEdition('Edition A', undefined)).toBe(false);
  });
  it('adds and removes available slots without removing paid places', () => {
    expect(remainingVendorSlots({ ...option, spots: 5 }, 2)).toBe(3);
    expect(validateVendorOption({ ...option, spots: 1 }, 2)).toContain('at least 2');
    expect(validateVendorOption({ ...option, spots: 2 }, 2)).toBeNull();
  });
  it('permits closing an empty category or making it unlimited', () => {
    expect(validateVendorOption({ ...option, spots: 0 }, 0)).toBeNull();
    expect(remainingVendorSlots({ ...option, spots: null }, 100)).toBeNull();
  });
  it('accepts edited whole naira prices, not invalid amounts', () => {
    expect(validateVendorOption({ ...option, price: 45000 }, 0)).toBeNull();
    for (const price of [0, -1, 1.5, NaN, 20000001]) expect(validateVendorOption({ ...option, price }, 0)).not.toBeNull();
  });
  it('rejects fractional, negative or invalid slots', () => {
    for (const spots of [-1, 1.5, NaN, 10001]) expect(validateVendorOption({ ...option, spots }, 0)).not.toBeNull();
  });
});
