import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Save, Store, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/sonner';
import { validateVendorOption, validateVendorCategories, newVendorCategory, remainingVendorSlots, vendorDraftMatchesEdition, type VendorOption, type VendorSettings as Settings } from '@/lib/vendor-settings';

export default function VendorSettings() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [draft, setDraft] = useState<{ edition: string; options: VendorOption[] } | null>(null);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<VendorOption | null>(null);
  const access = useQuery({ queryKey: ['vendor-settings-access'], retry: false, queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return 'signed-out';
    const result = await supabase.rpc('has_role', { _user_id: data.user.id, _role: 'admin' });
    if (result.error) throw result.error;
    return result.data ? 'admin' : 'denied';
  }});
  useEffect(() => { if (access.data === 'signed-out') navigate('/staff?next=/staff/vendors', { replace: true }); }, [access.data, navigate]);
  const settings = useQuery({ queryKey: ['vendor-settings'], enabled: access.data === 'admin', queryFn: async () => {
    const result = await supabase.rpc('get_vendor_settings');
    if (result.error) throw result.error;
    if (!result.data) throw new Error('No active edition is available.');
    return result.data as unknown as Settings;
  }});
  const options = draft?.options ?? settings.data?.options ?? [];
  const editionChanged = !!draft && !vendorDraftMatchesEdition(draft.edition, settings.data?.edition);
  const invalid = validateVendorCategories(options) || options.map(o => validateVendorOption(o, settings.data?.counts[o.key] ?? 0)).find(Boolean);
  const save = useMutation({ mutationFn: async () => {
    if (!settings.data || !draft || invalid || editionChanged) throw new Error(editionChanged ? 'Edition changed. Discard these edits and start again.' : invalid || 'Load settings before saving.');
    const result = await supabase.rpc('save_vendor_settings', { p_edition: draft.edition, p_options: JSON.parse(JSON.stringify(options.map(o => ({ ...o, label: o.label.trim() })))) });
    if (result.error) throw result.error;
  }, onSuccess: async () => {
    setDraft(null); setError('');
    await client.invalidateQueries({ queryKey: ['vendor-settings'] });
    await client.invalidateQueries({ queryKey: ['vendor-availability'] });
    toast.success('Vendor categories, prices and slots saved. New registrations use these settings.');
  }, onError: (e: Error) => setError(e.message) });
  function edit(key: string, patch: Partial<VendorOption>) { if (!settings.data || editionChanged) return; setError(''); setDraft({ edition: draft?.edition ?? settings.data.edition, options: options.map(o => o.key === key ? { ...o, ...patch } : o) }); }
  function add(category: string) {
    if (!settings.data || editionChanged || save.isPending || options.length >= 200) return;
    setDraft({ edition: draft?.edition ?? settings.data.edition, options: [...options, newVendorCategory(category)] });
    setError('');
  }
  function removeCategory(key: string) {
    if (!settings.data || save.isPending || editionChanged) return;
    setDraft({ edition: draft?.edition ?? settings.data.edition, options: options.filter(o => o.key !== key) });
    setError('');
    setRemoving(null);
  }
  if (access.isPending) return <main className="min-h-screen flex items-center justify-center"><Loader2 aria-label="Checking staff access" className="animate-spin text-primary" /></main>;
  if (access.data !== 'admin') return <main className="p-10"><p role="alert">{access.error ? 'Could not check staff access. Please try again.' : 'Admin access is required to edit vendor settings.'}</p><Button asChild><Link to="/staff">Staff sign-in</Link></Button></main>;
  return <main className="min-h-screen bg-background px-4 py-10"><div className="mx-auto max-w-4xl space-y-6">
    <Button asChild variant="ghost"><Link to="/staff"><ArrowLeft />Staff Dashboard</Link></Button>
    <header><div className="flex items-center gap-3"><Store className="text-primary" /><h1 className="font-display text-3xl font-bold">Vendor settings</h1></div><p className="mt-2 text-muted-foreground">Add, rename or delete vendor categories, and adjust registration prices and total slots for the current edition.</p><p className="mt-2 text-primary">{settings.data?.edition}</p></header>
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground">Available slots = total slots minus paid registrations. Set total slots to the booked count to close a category, or choose unlimited. Existing paid registrations and their prices stay unchanged.</div>
    {settings.isPending ? <Loader2 aria-label="Loading vendor settings" className="animate-spin" /> : settings.error ? <div role="alert">Could not load vendor settings. <Button variant="outline" onClick={() => void settings.refetch()}>Try again</Button></div> : <>
      {['Consumable', 'Non-Consumable'].map(category => <section key={category} className="space-y-3"><div className="flex items-center justify-between gap-3 flex-wrap"><h2 className="font-display text-xl font-bold">{category}</h2><Button variant="outline" disabled={save.isPending || editionChanged || options.length >= 200} onClick={() => add(category)}><Plus />Add {category.toLowerCase()} category</Button></div>{options.filter(o => o.category === category).map(o => {
        const isNew = !settings.data?.options.some(saved => saved.key === o.key);
        const booked = settings.data?.counts[o.key] ?? 0;
        const remaining = remainingVendorSlots(o, booked);
        const validation = validateVendorOption(o, booked);
        return <div key={o.key} className="rounded-xl border border-border bg-card p-5 space-y-4"><div className="flex justify-between flex-wrap gap-2"><h3 className="font-semibold">{o.label || `New ${category.toLowerCase()} category`}{isNew && <span className="ml-2 text-xs text-primary">Unsaved</span>}</h3><p className="text-sm text-muted-foreground">{booked} booked · {remaining === null ? 'Unlimited availability' : `${remaining} available`}</p></div>
          <div className="flex items-end gap-3"><div className="flex-1"><Label htmlFor={`name-${o.key}`}>Category name — {category}</Label><Input id={`name-${o.key}`} value={o.label} maxLength={100} placeholder="Enter product or service name" disabled={save.isPending || editionChanged} onChange={e => edit(o.key, { label: e.target.value })} className="mt-2" /></div><Button variant="outline" size="icon" aria-label={`Delete ${o.label || category} category`} disabled={save.isPending || editionChanged} onClick={() => isNew ? removeCategory(o.key) : setRemoving(o)}><Trash2 /></Button></div>
          <div className="grid sm:grid-cols-2 gap-4"><div><Label htmlFor={`price-${o.key}`}>Price (₦) — {o.label}</Label><Input id={`price-${o.key}`} type="number" min={1} max={20000000} step={1} value={Number.isNaN(o.price) ? '' : o.price} disabled={save.isPending} onChange={e => edit(o.key, { price: e.target.value === '' ? NaN : Number(e.target.value) })} className="mt-2" /></div>
          <div><Label htmlFor={`slots-${o.key}`}>Total slots — {o.label}</Label><Input id={`slots-${o.key}`} type="number" min={booked} max={10000} step={1} value={o.spots === null || Number.isNaN(o.spots) ? '' : o.spots} placeholder={o.spots === null ? 'Unlimited' : 'Total slots'} disabled={o.spots === null || save.isPending} onChange={e => edit(o.key, { spots: e.target.value === '' ? NaN : Number(e.target.value) })} className="mt-2" /><label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={o.spots === null} disabled={save.isPending} onChange={e => edit(o.key, { spots: e.target.checked ? null : booked })} />Unlimited slots — {o.label}</label></div></div>
          {validation && <p role="alert" className="text-destructive text-sm">{validation}</p>}
        </div>;
      })}</section>)}
      {editionChanged && <p role="alert" className="text-destructive">The active edition changed. Discard these edits before editing the new edition.</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <div className="sticky bottom-4 flex gap-3 rounded-xl border border-border bg-card p-4 shadow-xl"><Button disabled={!draft || !!invalid || editionChanged || save.isPending} onClick={() => save.mutate()}>{save.isPending ? <Loader2 className="animate-spin" /> : <Save />}{save.isPending ? 'Saving…' : 'Save vendor settings'}</Button><Button variant="outline" disabled={!draft || save.isPending} onClick={() => { setDraft(null); setError(''); }}>Discard changes</Button></div>
    </>}
    <AlertDialog open={!!removing} onOpenChange={open => { if (!open) setRemoving(null); }}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete {removing?.label} category?</AlertDialogTitle><AlertDialogDescription>This removes the category from new registrations after you save vendor settings. Existing vendor registrations, their original category names and payments stay unchanged. You can undo this with Discard changes before saving.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={save.isPending || editionChanged} onClick={() => { if (removing) removeCategory(removing.key); }}>Delete category</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </div></main>;
}
