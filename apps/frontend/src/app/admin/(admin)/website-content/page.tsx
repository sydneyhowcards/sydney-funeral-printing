"use client";
import { useEffect, useState } from 'react';
import { ArtworkContent, ArtworkSection, DEFAULT_ARTWORK_CONTENT, SiteNoticeContent, DEFAULT_SITE_NOTICE } from '@sfp/shared-types';
import { getArtworkContent, saveArtworkContent } from '@/lib/artwork-content-api';
import { getSiteNotice, saveSiteNotice } from '@/lib/site-notice-api';
import { uploadMedia } from '@/lib/media-client';
import { ArtworkGuidance } from '@/components/ArtworkGuidance';
import { TextSuggestionsEditor } from '@/components/TextSuggestionsEditor';
import { PostageNoticeEditor } from '@/components/PostageNoticeEditor';
import { normalizeUploadUrl } from '@/lib/image-url';
import { toast } from 'react-hot-toast';
import { Construction, Eye, Save } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const inputClass = 'mt-1 w-full rounded-md border bg-white p-3 text-sm text-slate-800';
export default function WebsiteContentPage() {
  const [content, setContent] = useState<ArtworkContent>(DEFAULT_ARTWORK_CONTENT);
  const [notice, setNotice] = useState<SiteNoticeContent>(DEFAULT_SITE_NOTICE);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [noticeBusy, setNoticeBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewNoticeModal, setPreviewNoticeModal] = useState(false);

  useEffect(() => {
    Promise.all([
      getArtworkContent().then(setContent),
      getSiteNotice().then(setNotice),
    ])
      .catch(() => {
        setLoadFailed(true);
        toast.error('Content could not be loaded. Reload before editing.');
      })
      .finally(() => setLoading(false));
  }, []);

  function section(index: number, patch: Partial<ArtworkSection>) { setContent(previous => ({ ...previous, sections: previous.sections.map((item, i) => i === index ? { ...item, ...patch } : item) })); }
  async function image(index: number, file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast.error('Choose an image smaller than 10 MB'); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast.error('Choose a JPEG, PNG or WebP image'); return; }
    setBusy(true);
    try { const media = await uploadMedia(file); section(index, { imageUrl: normalizeUploadUrl(media.url) }); toast.success('Image uploaded. Save to publish it.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Upload failed'); }
    finally { setBusy(false); }
  }
  async function save() { setBusy(true); try { setContent(await saveArtworkContent(content)); toast.success('Website content published'); } catch (error) { toast.error(error instanceof Error ? error.message : 'Save failed'); } finally { setBusy(false); } }

  async function saveNotice() {
    setNoticeBusy(true);
    try {
      const saved = await saveSiteNotice(notice);
      setNotice(saved);
      toast.success(saved.enabled ? 'Under-development banner enabled & saved' : 'Under-development banner disabled & saved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save banner');
    } finally {
      setNoticeBusy(false);
    }
  }

  if (loading) return <p className="p-8">Loading website content...</p>;
  if (loadFailed) return <div className="p-8 space-y-4"><p>Content could not be loaded. Your published content has not been changed.</p><button onClick={() => window.location.reload()} className={inputClass}>Reload</button></div>;
  return <div className="p-4 md:p-8 max-w-6xl space-y-10">
    {/* Section 1: Under Development Banner Card */}
    <div className="bg-white border-2 border-amber-200 rounded-2xl p-6 shadow-md space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Construction className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Website Under Development Popup Banner</h2>
            <p className="text-xs text-slate-500">Pops up for visitors on the public storefront to inform them the site is under development.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewNoticeModal(true)}
            className="border border-slate-300 text-slate-700 hover:bg-slate-50 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" /> Preview Popup
          </button>
          <button
            type="button"
            disabled={noticeBusy}
            onClick={saveNotice}
            className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-sm"
          >
            <Save className="w-3.5 h-3.5" /> {noticeBusy ? 'Saving...' : 'Save Banner Settings'}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <label className="flex items-center gap-3 cursor-pointer p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl">
          <input
            type="checkbox"
            checked={notice.enabled}
            onChange={(e) => setNotice({ ...notice, enabled: e.target.checked })}
            className="w-5 h-5 accent-amber-600 rounded cursor-pointer"
          />
          <div>
            <span className="font-bold text-slate-900 text-sm block">
              Enable &ldquo;Website Under Development&rdquo; Banner
            </span>
            <span className="text-xs text-slate-500">
              When checked, all visitors to the public storefront will see the large popup notice upon visit. Uncheck when the site is fully launched.
            </span>
          </div>
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Banner Heading
            </label>
            <input
              className={inputClass}
              value={notice.title}
              onChange={(e) => setNotice({ ...notice, title: e.target.value })}
              placeholder="E.g. Website Currently Under Development"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Support Email
            </label>
            <input
              type="email"
              className={inputClass}
              value={notice.supportEmail}
              onChange={(e) => setNotice({ ...notice, supportEmail: e.target.value })}
              placeholder="support@sydneyfuneralprinting.com.au"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Banner Notice Message
          </label>
          <textarea
            rows={3}
            className={inputClass}
            value={notice.message}
            onChange={(e) => setNotice({ ...notice, message: e.target.value })}
            placeholder="Explain that the site is currently under development..."
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Dismiss Button Label
          </label>
          <input
            className={inputClass}
            value={notice.buttonLabel}
            onChange={(e) => setNotice({ ...notice, buttonLabel: e.target.value })}
            placeholder="I Understand — Continue to Website"
          />
        </div>
      </div>
    </div>

    {/* Pick-up or Postage popup */}
    <PostageNoticeEditor />

    {/* Section 2: Using AI page */}
    <div className="space-y-6">
      <header><h1 className="text-2xl font-bold">Using AI page</h1><p className="text-slate-600">Edit the text of the &ldquo;Using AI&rdquo; page (button on the home and pricing pages), and its example photos. Use Preview changes to check the layout, then Save and publish to update the website.</p></header>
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
    </div>

    {/* Section 3: Artwork Specifications page */}
    <div className="border-t pt-10">
      <TextSuggestionsEditor />
    </div>

    {/* Admin Preview Dialog for the Banner */}
    <Dialog open={previewNoticeModal} onOpenChange={setPreviewNoticeModal}>
      <DialogContent showCloseButton={true} className="sm:max-w-xl p-0 overflow-hidden border-2 border-[#1C75BC]/30 shadow-2xl rounded-2xl bg-white">
        <div className="bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div className="w-14 h-14 rounded-2xl bg-slate-950 text-amber-400 flex items-center justify-center mb-3 shadow-md">
            <Construction className="w-8 h-8" />
          </div>
          <span className="inline-block bg-slate-950 text-amber-400 text-[11px] font-black uppercase tracking-widest px-3 py-1 rounded-full mb-1">
            Important Announcement (Preview)
          </span>
        </div>
        <div className="p-6 md:p-8 space-y-5">
          <DialogHeader className="text-center sm:text-center space-y-2">
            <DialogTitle className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">
              {notice.title || "Website Currently Under Development"}
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-sm md:text-base leading-relaxed pt-1">
              {notice.message}
            </DialogDescription>
          </DialogHeader>
          <div className="bg-[#E8F1F8] border border-[#1C75BC]/20 rounded-xl p-4 flex flex-col sm:flex-row items-center sm:items-start gap-3.5 text-center sm:text-left">
            <div className="space-y-0.5 text-xs">
              <span className="font-bold text-[#1C75BC] block uppercase tracking-wider text-[11px]">
                Need Assistance or Have an Urgent Order?
              </span>
              <p className="text-slate-600 leading-normal">
                Our team is available to assist you directly at{" "}
                <span className="font-bold text-[#1C75BC] underline">
                  {notice.supportEmail || "support@sydneyfuneralprinting.com.au"}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPreviewNoticeModal(false)}
            className="w-full bg-[#1C75BC] hover:bg-[#155a8f] text-white py-4 rounded-xl text-base font-bold transition-all cursor-pointer"
          >
            {notice.buttonLabel || "I Understand — Continue to Website"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  </div>;
}
