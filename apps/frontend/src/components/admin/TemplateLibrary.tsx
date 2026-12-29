"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { fetchCategories, Category } from '@/lib/categories-store';
import { adminTemplates, TemplateList, TemplateIndexItem, CategoryAudit } from '@/lib/admin-templates-api';
import { previewRatio } from '@/lib/website-editor';
import { normalizeUploadUrl } from '@/lib/image-url';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';
import { addTemplateFromFile } from '@/lib/template-file';
import { PersonalTemplateImport } from './PersonalTemplateImport';

export function TemplateLibrary({ categoryId }: { categoryId?: string }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [result, setResult] = useState<TemplateList>();
  const [audit, setAudit] = useState<CategoryAudit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('newest');
  const [revision, setRevision] = useState(0);
  const [copying, setCopying] = useState<TemplateIndexItem>();
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [busy, setBusy] = useState(false);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [selectedPages, setSelectedPages] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const unassigned = categoryId === '__unassigned__';
  const category = categories.find(item => item.id === categoryId);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const [products, list, report] = await Promise.all([fetchCategories(), adminTemplates.list(categoryId, search, page, sort), unassigned ? adminTemplates.audit() : Promise.resolve([])]);
        if (!active) return;
        if (!products.length) throw new Error('Products could not be loaded. Retry before managing templates.');
        setCategories(products); setResult(list); setAudit(report);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Could not load templates'); }
      finally { if (active) setLoading(false); }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [categoryId, search, page, sort, revision, unassigned]);

  const refresh = () => setRevision(value => value + 1);
  const folder = (id: string) => `/admin/add-design/${encodeURIComponent(id)}`;
  async function copy() {
    if (!copying || !name.trim() || !destination || busy) return;
    setBusy(true);
    try { await adminTemplates.copy(copying.id, name.trim(), destination); setCopying(undefined); toast.success('New template saved'); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Copy failed'); }
    finally { setBusy(false); }
  }
  async function addFromFile(file?: File) {
    if (!file || !category || busy) return;
    setBusy(true);
    try { const title = await addTemplateFromFile(file, category); toast.success(`"${title}" added`); setSearch(''); setPage(1); setSort('newest'); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'The template could not be added'); }
    finally { setBusy(false); if (fileInput.current) fileInput.current.value = ''; }
  }
  async function remove(item: TemplateIndexItem) {
    if (!window.confirm(`Delete template "${item.title}"? This cannot be undone.`)) return;
    setBusy(true);
    try { await adminTemplates.remove(item.id); if (result?.items.length === 1 && page > 1) setPage(value => value - 1); else refresh(); toast.success('Template deleted'); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Delete failed'); }
    finally { setBusy(false); }
  }
  async function assign(item: TemplateIndexItem) {
    const id = assignments[item.id] || audit.find(row => row.id === item.id)?.suggestedCategoryId;
    if (!id) return;
    setBusy(true);
    try { await adminTemplates.assign(item.id, id); refresh(); toast.success('Product assignment saved; artwork dimensions retained'); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Assignment failed'); }
    finally { setBusy(false); }
  }
  return <div className="p-4 md:p-8 space-y-6 max-w-7xl">
    <nav aria-label="Breadcrumb"><Link className="underline" href="/admin/add-design">Templates</Link>{categoryId && <span> / {unassigned ? 'Unassigned' : category?.name || 'Product'}</span>}</nav>
    <header className="flex flex-wrap gap-4 items-center justify-between"><div><h1 className="text-3xl font-bold">{categoryId ? `${unassigned ? 'Unassigned' : category?.name || ''} Templates` : 'Templates'}</h1><p className="text-slate-600">{categoryId ? 'Manage reusable templates for this product.' : 'Choose a product to manage its templates.'}</p></div>
      {category && <div className="flex flex-wrap items-center gap-3">{category.fields?.find(field => field.key === 'pages' || field.key === 'page') && <label>Pages <select value={selectedPages} onChange={e => setSelectedPages(e.target.value)} className="border rounded p-2"><option value="">Default</option>{category.fields.find(field => field.key === 'pages' || field.key === 'page')?.values.map(value => <option key={value}>{value}</option>)}</select></label>}<Button asChild><Link href={`/admin/admin-editor-v2?${new URLSearchParams({ categoryId: category.id, category: category.name, ...(selectedPages ? { pages: selectedPages } : {}) })}`}>Add template</Link></Button><input ref={fileInput} type="file" accept=".json,application/json" className="hidden" aria-label="Template file" onChange={e => addFromFile(e.target.files?.[0])} /><Button variant="outline" disabled={busy} onClick={() => fileInput.current?.click()}>{busy ? 'Please wait...' : 'Add template from file'}</Button></div>}
    </header>
    {error && <div role="alert" className="border border-red-200 rounded p-4 text-red-700">{error} <button className="underline" onClick={refresh}>Retry</button></div>}
    {!categoryId && result && !error && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[...categories.map(item => ({ id: item.id, name: item.name })), { id: '__unassigned__', name: 'Unassigned - review' }].map(item => <Link key={item.id} href={folder(item.id)} className="border rounded-xl bg-white p-6 hover:border-blue-500"><h2 className="font-semibold">{item.name}</h2><p className="text-slate-500">{result.counts[item.id] || 0} templates</p></Link>)}</div>}
    {!categoryId && !loading && !error && <PersonalTemplateImport categories={categories} onSaved={refresh} />}
    {categoryId && <div className="flex flex-wrap gap-3"><label className="flex-1 min-w-48">Search templates<input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} maxLength={100} className="block border rounded p-2 w-full" placeholder="Template name" /></label><label>Sort<select value={sort} onChange={e => { setSort(e.target.value); setPage(1); }} className="block border rounded p-2"><option value="newest">Newest first</option><option value="name">Name A-Z</option></select></label></div>}
    {unassigned && <p className="text-sm text-slate-600">These templates have missing or invalid product assignments. Suggested matches use exact product names. Review the original size before assigning; assignment does not resize artwork.</p>}
    {loading && <p role="status">Loading templates...</p>}
    {categoryId && !loading && !error && result && <>
      <p>{result.total} templates</p>
      {!result.items.length && <p>No templates found{search ? ' for this search' : ' in this product'}.</p>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{result.items.map(item => <article key={item.id} className="border rounded-xl overflow-hidden bg-white flex flex-col">
        <Link href={`/admin/admin-editor-v2?${new URLSearchParams({ designId: item.id, ...(unassigned ? {} : { categoryId: categoryId!, category: category?.name || item.category }) })}`} className="block bg-slate-100 p-3" aria-label={`Edit ${item.title}`}>
          <div style={{ aspectRatio: previewRatio(item), maxHeight: 320 }} className="mx-auto flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {item.thumbnailUrl ? <img src={normalizeUploadUrl(item.thumbnailUrl)} alt={item.title} className="w-full h-full object-contain" /> : <span>No preview</span>}
          </div>
        </Link>
        <div className="p-4 space-y-3 mt-auto"><h2 className="font-semibold break-words">{item.title}</h2>
          {unassigned && <><p className="text-xs">Original product: {item.category || 'Unknown'}</p><label className="text-sm">Assign product<select className="block border rounded p-2 w-full" value={assignments[item.id] ?? audit.find(row => row.id === item.id)?.suggestedCategoryId ?? ''} onChange={e => setAssignments(previous => ({ ...previous, [item.id]: e.target.value }))}><option value="">Choose product</option>{categories.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label><button disabled={busy || !(assignments[item.id] || audit.find(row => row.id === item.id)?.suggestedCategoryId)} onClick={() => assign(item)} className="underline disabled:opacity-50">Save assignment</button></>}
          <button className="text-blue-700 underline text-sm disabled:opacity-50" disabled={busy} onClick={() => { setCopying(item); setName(`${item.title} copy`); setDestination(unassigned ? '' : categoryId!); }}>Save as new template</button>
          <button className="block text-red-700 underline text-sm disabled:opacity-50" disabled={busy} onClick={() => remove(item)}>Delete template</button>
        </div>
      </article>)}</div>
      <div className="flex items-center gap-4"><Button variant="outline" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</Button><span>Page {page} of {Math.max(1, Math.ceil(result.total / result.limit))}</span><Button variant="outline" disabled={page * result.limit >= result.total} onClick={() => setPage(value => value + 1)}>Next</Button></div>
    </>}
    <Dialog open={!!copying} onOpenChange={open => { if (!open && !busy) setCopying(undefined); }}><DialogContent><DialogHeader><DialogTitle>Save as new template</DialogTitle><DialogDescription>Create a named copy. The original template stays unchanged.</DialogDescription></DialogHeader>
      <label>Template name<input maxLength={200} className="block border rounded p-2 w-full" value={name} onChange={e => setName(e.target.value)} disabled={busy} /></label>
      <label>Product<select className="block border rounded p-2 w-full" value={destination} onChange={e => setDestination(e.target.value)} disabled={busy || !unassigned}><option value="">Choose product</option>{categories.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
      <p className="text-sm text-slate-500">The copy retains its page dimensions and artwork.</p>
      <Button disabled={busy || !name.trim() || !destination} onClick={copy}>{busy ? 'Saving...' : 'Save as new template'}</Button><Button variant="outline" disabled={busy} onClick={() => setCopying(undefined)}>Cancel</Button>
    </DialogContent></Dialog>
  </div>;
}
