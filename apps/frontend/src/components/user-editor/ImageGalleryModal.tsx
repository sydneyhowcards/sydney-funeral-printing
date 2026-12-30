"use client";
import { useAuth } from '@/context/AuthContext';
import { useEffect, useRef, useState } from 'react';
import { Upload, Images, Instagram, Facebook, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { getMedia, uploadMedia, Media } from '@/lib/media-client';
import { normalizeUploadUrl } from '@/lib/image-url';
import { socialPhotos } from '@/lib/social-photos-api';
import { SocialPhotoPicker } from './SocialPhotoPicker';
import { toast } from 'react-hot-toast';

function GoogleDriveIcon({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 87.3 78" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <path d="M6.6 66.85L10.45 73.5C11.25 74.9 12.4 76 13.75 76.8L27.5 53H0C0 54.55 0.4 56.1 1.2 57.5L6.6 66.85Z" fill="#0066DA" />
      <path d="M43.65 25L29.9 1.2C28.55 2 27.4 3.1 26.6 4.5L1.2 48.5C0.4 49.9 0 51.45 0 53H27.5L43.65 25Z" fill="#00AC47" />
      <path d="M73.55 76.8C74.9 76 76.05 74.9 76.85 73.5L86.1 57.5C86.9 56.1 87.3 54.55 87.3 53H59.8L73.55 76.8Z" fill="#EA4335" />
      <path d="M43.65 25L57.4 1.2C56.05 0.4 54.5 0 52.9 0H34.4C32.8 0 31.25 0.45 29.9 1.2L43.65 25Z" fill="#00832D" />
      <path d="M59.8 53H27.5L13.75 76.8C15.1 77.6 16.65 78 18.25 78H69.05C70.65 78 72.2 77.55 73.55 76.8L59.8 53Z" fill="#2684FC" />
      <path d="M73.4 26.5L60.7 4.5C59.9 3.1 58.75 2 57.4 1.2L43.65 25L59.8 53H87.25C87.25 51.45 86.85 49.9 86.05 48.5L73.4 26.5Z" fill="#FFBA00" />
    </svg>
  );
}

const OTHER_SOURCES = [
  { value: 'gallery', title: 'My gallery', Icon: Images },
  { value: 'google', title: 'Google Drive', Icon: GoogleDriveIcon },
  { value: 'facebook', title: 'Facebook', Icon: Facebook },
  { value: 'instagram', title: 'Instagram', Icon: Instagram },
] as const;

type Source = 'gallery' | 'google' | 'facebook' | 'instagram';

const isGooglePickerElement = (target: EventTarget | null): boolean =>
  typeof Element !== 'undefined' &&
  target instanceof Element &&
  Boolean(target.closest('.picker-dialog, .picker-dialog-bg'));

export function ImageGalleryModal({ isOpen, onClose, onSelectImage, designId, isAdminMode, replacing }: { isOpen: boolean; onClose: () => void; onSelectImage: (url: string) => void; designId?: string; isAdminMode?: boolean; /** The photo takes the place of one already on the page. */ replacing?: boolean }) {
  const { user } = useAuth();
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [source, setSource] = useState<Source>('gallery');
  const [pickerOpen, setPickerOpen] = useState(false);
  // Only offer the services that are switched on, so nobody clicks one that cannot connect.
  const [available, setAvailable] = useState<Partial<Record<Source, boolean>>>({});
  const file = useRef<HTMLInputElement>(null);
  // The second click of a double-click lands outside the window just as it opens; that must not close it.
  const openedAt = useRef(0);
  useEffect(() => {
    if (!isOpen) return;
    openedAt.current = Date.now();
    let active = true;
    // Schedule the request state together so closing/reopening cannot apply an old response.
    queueMicrotask(() => {
      if (!active) return;
      setSource('gallery');
      setPickerOpen(false);
      if (!user) { setMedia([]); setLoading(false); return; }
      setLoading(true);
      getMedia(designId).then(data => { if (active) setMedia(data); }).catch(() => { if (active) toast.error('Could not load gallery photos'); }).finally(() => { if (active) setLoading(false); });
    });
    return () => { active = false; };
  }, [isOpen, designId, user]);
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    if (user) socialPhotos.providers().then(data => { if (active) setAvailable(data); }).catch(() => undefined);
    return () => { active = false; };
  }, [isOpen, user]);
  const otherSources = OTHER_SOURCES.filter(({ value }) => value === 'gallery' || available[value]);
  function selected(item: Media) {
    const normalizedItem = { ...item, url: normalizeUploadUrl(item.url) };
    setMedia(previous => [normalizedItem, ...previous]);
    onSelectImage(normalizedItem.url);
    onClose();
  }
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
  return <Dialog open={isOpen} modal={source !== 'google'} onOpenChange={open => { if (!open && !pickerOpen) { setPickerOpen(false); onClose(); } }}><DialogContent className="sm:max-w-[760px] max-h-[90vh] overflow-y-auto p-0" onPointerDownOutside={event => { if (Date.now() - openedAt.current < 600 || pickerOpen || isGooglePickerElement(event.target)) event.preventDefault(); }} onFocusOutside={event => { if (pickerOpen || isGooglePickerElement(event.target)) event.preventDefault(); }} onInteractOutside={event => { if (pickerOpen || isGooglePickerElement(event.target)) event.preventDefault(); }} onEscapeKeyDown={event => { if (pickerOpen) event.preventDefault(); }}>
    <DialogHeader className="p-6 pb-3"><DialogTitle>Add a photo</DialogTitle><DialogDescription>Choose a photo from your phone, tablet or computer.{replacing && ' It will take the place of the one on your card.'}</DialogDescription></DialogHeader>
    <div className="px-6 pb-4">
      <button type="button" disabled={uploading} onClick={() => file.current?.click()} className="w-full rounded-xl bg-[#1C75BC] hover:bg-[#155d96] disabled:opacity-70 text-white px-6 py-7 flex flex-col items-center gap-2"><Upload size={34} aria-hidden="true" /><span className="text-xl font-semibold">{uploading ? 'Adding your photo...' : 'Choose from my device'}</span><span className="text-sm text-white/90">JPEG, PNG, WebP or GIF, up to 10 MB</span></button>
      {user ? <>
      <p className="mt-5 mb-2 text-sm text-slate-600">{otherSources.length > 1 ? 'Or choose from' : 'Or use a photo you have already added'}</p>
      {otherSources.length > 1 && <div className="flex flex-wrap gap-2">
        {otherSources.map(({ value, title, Icon }) => <button key={value} type="button" onClick={() => { setPickerOpen(false); setSource(value); }} aria-pressed={source === value} className={`border rounded-lg px-4 py-2 flex items-center gap-2 text-sm ${source === value ? 'border-[#1C75BC] bg-blue-50 text-[#1C75BC]' : ''}`}><Icon size={18} />{title}</button>)}
      </div>}
      </> : !isAdminMode && <p className="mt-4 text-sm text-slate-600">You don’t need an account to try this. Your photo stays on your device until you save or order.</p>}
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => upload(event.target.files?.[0])} className="hidden" aria-label="Choose a photo from your device" />
    </div>
    {user && <div className="p-6 pt-2 min-h-64 bg-slate-50">
      {source !== 'gallery' ? <SocialPhotoPicker key={source} provider={source} designId={designId} onImport={selected} onPickerOpenChange={setPickerOpen} /> : loading ? <div role="status" className="flex gap-2 justify-center p-8"><Loader2 className="animate-spin" />Loading gallery...</div> : media.length ? <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">{media.map(item => { const imgUrl = normalizeUploadUrl(item.url); return <button type="button" key={item._id} onClick={() => { onSelectImage(imgUrl); onClose(); }} className="aspect-square border rounded-lg bg-white overflow-hidden" aria-label={`Use ${item.filename}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imgUrl} alt={item.filename} className="w-full h-full object-contain" />
      </button>; })}</div> : <p className="py-10 text-center text-slate-500">No gallery photos yet. Photos you add will appear here.</p>}
    </div>}
  </DialogContent></Dialog>;
}
