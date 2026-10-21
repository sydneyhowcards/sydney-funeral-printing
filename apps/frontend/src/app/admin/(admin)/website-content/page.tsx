"use client";
import { useEffect, useState } from 'react';
import { ArtworkContent, ArtworkSection, DEFAULT_ARTWORK_CONTENT } from '@sfp/shared-types';
import { getArtworkContent, saveArtworkContent } from '@/lib/artwork-content-api';
import { uploadMedia } from '@/lib/media-client';
import { ArtworkGuidance } from '@/components/ArtworkGuidance';
import { toast } from 'react-hot-toast';

const inputClass = 'mt-1 w-full rounded-md border bg-white p-3 text-sm text-slate-800';
export default function WebsiteContentPage() {
  const [content, setContent] = useState<ArtworkContent>(DEFAULT_ARTWORK_CONTENT);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  useEffect(() => { getArtworkContent().then(setContent).catch(() => { setLoadFailed(true); toast.error('Content could not be loaded. Reload before editing.'); }).finally(() => setLoading(false)); }, []);
  function section(index: number, patch: Partial<ArtworkSection>) { setContent(previous => ({ ...previous, sections: previous.sections.map((item, i) => i === index ? { ...item, ...patch } : item) })); }
  async function image(index: number, file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast.error('Choose an image smaller than 10 MB'); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast.error('Choose a JPEG, PNG or WebP image'); return; }
    setBusy(true);
    try { const media = await uploadMedia(file); section(index, { imageUrl: media.provider === 'local' ? new URL(media.url, window.location.origin).pathname : media.url }); toast.success('Image uploaded. Save to publish it.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Upload failed'); }
    finally { setBusy(false); }
  }
  async function save() { setBusy(true); try { setContent(await saveArtworkContent(content)); toast.success('Website content published'); } catch (error) { toast.error(error instanceof Error ? error.message : 'Save failed'); } finally { setBusy(false); } }
  if (loading) return <p className="p-8">Loading website content...</p>;
  if (loadFailed) return <div className="p-8 space-y-4"><p>Content could not be loaded. Your published content has not been changed.</p><button onClick={() => window.location.reload()} className={inputClass}>Reload</button></div>;
  return <div className="p-4 md:p-8 max-w-6xl space-y-6">
    <header><h1 className="text-2xl font-bold">Using AI &amp; Artwork Specifications</h1><p className="text-slate-600">Edit the page text and example photos below. Use Preview changes to check the layout, then Save and publish to update the website.</p></header>
    <div className="flex gap-3 flex-wrap"><button disabled={busy} onClick={save} className="bg-[#1C75BC] text-white px-5 py-3 rounded-lg disabled:opacity-50">{busy ? 'Please wait...' : 'Save and publish'}</button><button onClick={() => setPreview(!preview)} className="border px-5 py-3 rounded-lg">{preview ? 'Back to editing' : 'Preview changes'}</button><a href="/using-ai-artwork-specifications" target="_blank" rel="noreferrer" className="underline p-3">View published page</a></div>
    {preview ? <div className="bg-[#E8F1F8]"><ArtworkGuidance content={content} /></div> : <fieldset disabled={busy} className="space-y-8">
      <label className="block font-semibold">Page title<input className={inputClass} value={content.title} onChange={event => setContent({ ...content, title: event.target.value })} /></label>
      <label className="block font-semibold">Introduction (separate paragraphs with a blank line)<textarea rows={5} className={inputClass} value={content.introduction.join('\n\n')} onChange={event => setContent({ ...content, introduction: event.target.value.split('\n\n') })} /></label>
      {content.sections.map((item, index) => <section key={index} className="rounded-xl border p-5 space-y-4 bg-slate-50">
        <label className="block font-semibold">Section heading<input className={inputClass} value={item.title} onChange={event => section(index, { title: event.target.value })} /></label>
        {item.blocks.map((block, blockIndex) => <div key={blockIndex} className="space-y-2"><label className="block text-sm">Paragraph {blockIndex + 1}<textarea className={inputClass} rows={3} value={block.text} onChange={event => section(index, { blocks: item.blocks.map((value, i) => i === blockIndex ? { ...value, text: event.target.value } : value) })} /></label><label className="text-sm flex gap-2"><input type="checkbox" checked={block.example} onChange={event => section(index, { blocks: item.blocks.map((value, i) => i === blockIndex ? { ...value, example: event.target.checked } : value) })} />Show as a replaceable example (red)</label><button type="button" className="text-sm text-red-700 underline" disabled={item.blocks.length === 1} onClick={() => section(index, { blocks: item.blocks.filter((_, i) => i !== blockIndex) })}>Remove paragraph</button></div>)}
        <button type="button" className="underline text-sm" onClick={() => section(index, { blocks: [...item.blocks, { text: '', example: false }] })}>Add paragraph</button>
        <label className="block text-sm">Example image<input type="file" accept="image/jpeg,image/png,image/webp" className={inputClass} onChange={event => image(index, event.target.files?.[0])} /></label>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.imageUrl} alt={item.imageAlt} className="max-h-64 w-auto max-w-full rounded border object-contain" />
        <label className="block text-sm">Image URL<input className={inputClass} value={item.imageUrl} onChange={event => section(index, { imageUrl: event.target.value })} /></label>
        <label className="block text-sm">Image description<input className={inputClass} value={item.imageAlt} onChange={event => section(index, { imageAlt: event.target.value })} /></label>
        <label className="block text-sm">Image caption<input className={inputClass} value={item.imageCaption} onChange={event => section(index, { imageCaption: event.target.value })} /></label>
      </section>)}
      <label className="block font-semibold">Specifications heading<input className={inputClass} value={content.specificationsTitle} onChange={event => setContent({ ...content, specificationsTitle: event.target.value })} /></label>
      <label className="block font-semibold">Artwork specifications<textarea rows={8} className={inputClass} value={content.specifications} onChange={event => setContent({ ...content, specifications: event.target.value })} /></label>
    </fieldset>}
  </div>;
}
