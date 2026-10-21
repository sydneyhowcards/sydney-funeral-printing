"use client";
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { HardDrive, Images, Instagram, Facebook, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { getMedia, uploadMedia, Media } from '@/lib/media-client';
import { SocialPhotoPicker } from './SocialPhotoPicker';
import { toast } from 'react-hot-toast';

type Source = 'gallery' | 'facebook' | 'instagram';
export function ImageGalleryModal({ isOpen, onClose, onSelectImage, designId }: { isOpen: boolean; onClose: () => void; onSelectImage: (url: string) => void; designId?: string }) {
  const { user } = useAuth();
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [source, setSource] = useState<Source>('gallery');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    // Schedule the request state together so closing/reopening cannot apply an old response.
    queueMicrotask(() => {
      if (!active) return;
      setSource('gallery');
      if (!user) { setMedia([]); setLoading(false); return; }
      setLoading(true);
      getMedia(designId).then(data => { if (active) setMedia(data); }).catch(() => { if (active) toast.error('Could not load gallery photos'); }).finally(() => { if (active) setLoading(false); });
    });
    return () => { active = false; };
  }, [isOpen, designId, user]);
  function selected(item: Media) { setMedia(previous => [item, ...previous]); onSelectImage(item.url); onClose(); }
  async function upload(value?: File) {
    if (!value) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(value.type)) { toast.error('Select a JPEG, PNG, WebP or GIF image'); return; }
    if (value.size > 10 * 1024 * 1024) { toast.error('Images must be 10 MB or smaller'); return; }
    if (!user) {
      setUploading(true);
      const reader = new FileReader();
      reader.onload = () => { onSelectImage(String(reader.result)); setUploading(false); onClose(); };
      reader.onerror = () => { toast.error('The photo could not be read'); setUploading(false); };
      reader.readAsDataURL(value);
      return;
    }
    setUploading(true);
    try { selected(await uploadMedia(value, designId)); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Upload failed'); }
    finally { setUploading(false); if (file.current) file.current.value = ''; }
  }
  return <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="sm:max-w-[760px] max-h-[90vh] overflow-y-auto p-0">
    <DialogHeader className="p-6 pb-3"><DialogTitle>Add a photo</DialogTitle><DialogDescription>Upload from your device, choose a gallery photo, or connect a social account.</DialogDescription></DialogHeader>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-6 pb-4">
      <button type="button" disabled={uploading} onClick={() => file.current?.click()} className="border rounded-lg p-3 flex flex-col items-center gap-2 text-sm"><HardDrive size={22} />{uploading ? 'Uploading...' : 'My device'}</button>
      {([{ value: 'gallery', title: 'My gallery', Icon: Images }, { value: 'facebook', title: 'Facebook', Icon: Facebook }, { value: 'instagram', title: 'Instagram', Icon: Instagram }] as const).map(({ value, title, Icon }) => <button key={value} type="button" onClick={() => setSource(value)} aria-pressed={source === value} className={`border rounded-lg p-3 flex flex-col items-center gap-2 text-sm ${source === value ? 'border-[#1C75BC] bg-blue-50 text-[#1C75BC]' : ''}`}><Icon size={22} />{title}</button>)}
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => upload(event.target.files?.[0])} className="hidden" aria-label="Choose a photo from your device" />
    </div>
    <div className="p-6 pt-2 min-h-64 bg-slate-50">
      {source !== 'gallery' ? user ? <SocialPhotoPicker key={source} provider={source} designId={designId} onImport={selected} /> : <div className="space-y-3 py-6"><p>Sign in to connect your social account and import photos into your gallery.</p><Link href="/login?redirect=/editor" className="text-[#1C75BC] underline">Sign in</Link><p className="text-sm text-slate-500">You can still add a photo using My device without signing in.</p></div> : loading ? <div role="status" className="flex gap-2 justify-center p-8"><Loader2 className="animate-spin" />Loading gallery...</div> : media.length ? <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">{media.map(item => <button type="button" key={item._id} onClick={() => { onSelectImage(item.url); onClose(); }} className="aspect-square border rounded-lg bg-white overflow-hidden" aria-label={`Use ${item.filename}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.url} alt={item.filename} className="w-full h-full object-contain" />
      </button>)}</div> : <p className="py-10 text-center text-slate-500">No gallery photos yet. Choose My device to upload your first photo.</p>}
    </div>
  </DialogContent></Dialog>;
}
