import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import VendorSettings from './VendorSettings';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc, auth: { getUser: mocks.getUser } } }));
vi.mock('@/components/ui/sonner', () => ({ toast: { success: vi.fn() } }));
const options = [
  { key: 'food', label: 'Food', category: 'Consumable', price: 60000, spots: 3 },
  { key: 'jewelry', label: 'Jewelry', category: 'Non-Consumable', price: 30000, spots: null },
];
beforeEach(() => {
  cleanup(); vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: 'staff' } }, error: null });
  mocks.rpc.mockImplementation(async (name: string) => ({ error: null, data: name === 'has_role' ? true : name === 'get_vendor_settings' ? { edition: 'Test edition', options, counts: { food: 2 } } : null }));
});
async function open() {
  render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><VendorSettings /></QueryClientProvider></MemoryRouter>);
  await screen.findByRole('button', { name: 'Delete Food category' });
}
describe('Existing vendor category control', () => {
  it('renames existing categories in both sections, retaining their keys and booked places', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Category name — Consumable', { exact: true }), { target: { value: 'Hot meals' } });
    fireEvent.change(screen.getByLabelText('Category name — Non-Consumable', { exact: true }), { target: { value: 'Accessories' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save vendor settings' }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('save_vendor_settings', { p_edition: 'Test edition', p_options: [{ ...options[0], label: 'Hot meals' }, { ...options[1], label: 'Accessories' }] }));
  });
  it.each(['Food', 'Jewelry'])('confirms deletion of existing %s, including booked categories, only on save', async label => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: `Delete ${label} category` }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/Existing vendor registrations/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete category' }));
    expect(screen.queryByRole('button', { name: `Delete ${label} category` })).not.toBeInTheDocument();
    expect(mocks.rpc.mock.calls.some(([name]) => name === 'save_vendor_settings')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Save vendor settings' }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('save_vendor_settings', { p_edition: 'Test edition', p_options: options.filter(o => o.label !== label) }));
  });
  it('cancels a deletion and restores edits and deleted categories with Discard changes', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Food category' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Delete Food category' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Food category' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete category' }));
    fireEvent.change(screen.getByLabelText('Category name — Non-Consumable', { exact: true }), { target: { value: 'Renamed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.getByRole('button', { name: 'Delete Food category' })).toBeInTheDocument();
    expect(screen.getByLabelText('Category name — Non-Consumable', { exact: true })).toHaveValue('Jewelry');
  });
  it('rejects an empty name on an existing category', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Category name — Consumable', { exact: true }), { target: { value: ' ' } });
    expect(screen.getByRole('button', { name: 'Save vendor settings' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a category name');
  });
});