"use client";
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { adminTemplates, PersonalTemplateSource } from '@/lib/admin-templates-api';
import type { Category } from '@/lib/categories-store';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';

export function PersonalTemplateImport({ categories, onSaved }: { categories: Category[]; onSaved: () => void }) {
  const { user } = useAuth();
  const [result, setResult] = useState<Awaited<ReturnType<typeof adminTemplates.personal>>>();
  const [source, setSource] = useState<PersonalTemplateSource>();
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!user || !['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return null;
  async function load(page = 1) {
    setBusy(true); setError('');
    try { setResult(await adminTemplates.personal(page)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load personal designs'); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!source || busy || !name.trim() || !categoryId) return;
    setBusy(true);
    try { await adminTemplates.importPersonal(source._id, name.trim(), categoryId); setSource(undefined); toast.success('Private template created. Review it before publishing.'); onSaved(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Import failed'); }
    finally { setBusy(false); }
  }
  return <section className="border rounded-xl p-5 space-y-4">
    <h2 className="font-semibold">Recover templates saved as personal designs</h2>
    <p className="text-sm text-slate-600">Review your own saved designs and explicitly copy one into a product template. Copies start private; the original remains unchanged.</p>
    <Button variant="outline" disabled={busy} onClick={() => load()}>Review my personal designs</Button>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {result && <><p>{result.total} personal designs</p><ul className="space-y-3">{result.items.map(item => <li key={item._id} className="flex gap-3 justify-between border-b pb-2"><span>{item.title} <span className="text-slate-500 text-sm">{item.category}</span></span><button className="underline text-blue-700" disabled={busy} onClick={() => { setSource(item); setName(item.title); setCategoryId(categories.some(category => category.id === item.categoryId) ? item.categoryId! : ''); }}>Save as new template</button></li>)}</ul><div className="flex items-center gap-3"><Button variant="outline" disabled={busy || result.page <= 1} onClick={() => load(result.page - 1)}>Previous</Button><span>Page {result.page} of {Math.max(1, Math.ceil(result.total / result.limit))}</span><Button variant="outline" disabled={busy || result.page * result.limit >= result.total} onClick={() => load(result.page + 1)}>Next</Button></div></>}
    <Dialog open={!!source} onOpenChange={open => { if (!open && !busy) setSource(undefined); }}><DialogContent><DialogHeader><DialogTitle>Save as new template</DialogTitle><DialogDescription>Choose the product and a name for this private copy. Review its artwork before publishing.</DialogDescription></DialogHeader><label>Template name<input maxLength={200} className="border rounded p-2 block w-full" value={name} disabled={busy} onChange={e => setName(e.target.value)} /></label><label>Product<select className="border rounded p-2 block w-full" value={categoryId} disabled={busy} onChange={e => setCategoryId(e.target.value)}><option value="">Choose product</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><Button disabled={busy || !name.trim() || !categoryId} onClick={save}>{busy ? 'Saving...' : 'Save as new template'}</Button></DialogContent></Dialog>
  </section>;
}
