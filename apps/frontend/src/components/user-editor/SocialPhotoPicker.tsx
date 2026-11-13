"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { API_URL } from '@/lib/api-url';
import { openGoogleDrivePicker } from '@/lib/google-picker';
import { socialPhotos, SocialPhoto, SocialProvider } from '@/lib/social-photos-api';
import type { Media } from '@/lib/media-client';

function isExpiredSocialError(error: unknown) {
  return error instanceof Error && /expired|declined/i.test(error.message);
}

export function SocialPhotoPicker({
  provider,
  designId,
  onImport,
  onPickerOpenChange,
}: {
  provider: SocialProvider;
  designId?: string;
  onImport: (media: Media) => void;
  onPickerOpenChange?: (open: boolean) => void;
}) {
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [checking, setChecking] = useState(true);
  const [photos, setPhotos] = useState<SocialPhoto[]>([]);
  const [after, setAfter] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const popup = useRef<Window | null>(null);
  const mounted = useRef(true);
  const title =
    provider === 'google'
      ? 'Google Drive'
      : provider === 'facebook'
        ? 'Facebook'
        : 'Instagram';

  const select = useCallback(
    async (photoId: string, explicitConnectionId?: string) => {
      const activeId = explicitConnectionId || connectionId;
      if (!activeId) return;
      setBusy(true);
      setError('');
      try {
        const media = await socialPhotos.import(
          provider,
          activeId,
          photoId,
          designId,
        );
        if (mounted.current) onImport(media);
      } catch (e) {
        if (mounted.current) {
          if (isExpiredSocialError(e)) {
            setConnected(false);
            setConnectionId(null);
            setPhotos([]);
            setAfter(undefined);
          }
          setError(e instanceof Error ? e.message : 'Import failed');
        }
      } finally {
        if (mounted.current) setBusy(false);
      }
    },
    [provider, connectionId, designId, onImport],
  );

  const openDrivePicker = useCallback(
    async (id: string) => {
      setBusy(true);
      setError('');
      try {
        const config = await socialPhotos.picker(id);
        if (!mounted.current) return;
        onPickerOpenChange?.(true);
        const fileId = await openGoogleDrivePicker(config).finally(() => {
          onPickerOpenChange?.(false);
        });
        if (!mounted.current || !fileId) return;
        await select(fileId, id);
      } catch (e) {
        if (mounted.current) {
          if (isExpiredSocialError(e)) {
            setConnected(false);
            setConnectionId(null);
          }
          setError(
            e instanceof Error
              ? e.message
              : 'Could not open Google Drive Picker',
          );
        }
      } finally {
        if (mounted.current) setBusy(false);
      }
    },
    [onPickerOpenChange, select],
  );

  const loadMetaPhotos = useCallback(
    async (id: string, cursor?: string) => {
      setBusy(true);
      setError('');
      try {
        const result = await socialPhotos.list(provider, id, cursor);
        if (!mounted.current) return;
        setPhotos(previous =>
          cursor ? [...previous, ...result.photos] : result.photos,
        );
        setAfter(result.after);
        setConnected(true);
      } catch (e) {
        if (mounted.current) {
          if (isExpiredSocialError(e)) {
            setConnected(false);
            setConnectionId(null);
            setPhotos([]);
            setAfter(undefined);
          }
          setError(e instanceof Error ? e.message : 'Could not load photos');
        }
      } finally {
        if (mounted.current) setBusy(false);
      }
    },
    [provider],
  );

  const load = useCallback(
    async (id: string, cursor?: string) => {
      if (provider === 'google') {
        await openDrivePicker(id);
        return;
      }
      await loadMetaPhotos(id, cursor);
    },
    [provider, openDrivePicker, loadMetaPhotos],
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      onPickerOpenChange?.(false);
      popup.current?.close();
    };
  }, [onPickerOpenChange]);

  useEffect(() => {
    let cancelled = false;
    socialPhotos
      .connection(provider)
      .then(result => {
        if (cancelled) return;
        if (result.connected && result.connectionId) {
          setConnectionId(result.connectionId);
          setConnected(true);
          if (provider !== 'google') {
            void loadMetaPhotos(result.connectionId);
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [provider, loadMetaPhotos]);

  useEffect(() => {
    if (!connectionId || connected) return;
    let cancelled = false;
    let polling = false;
    const started = Date.now();
    const check = async () => {
      if (polling) return;
      polling = true;
      try {
        const result = await socialPhotos.status(provider, connectionId);
        if (cancelled) return;
        if (result.connected) {
          setConnected(true);
          popup.current?.close();
          await load(connectionId);
        } else if (result.expired || Date.now() - started > 10 * 60000) {
          setError('Connection expired or was not completed. Connect again.');
          setConnectionId(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Connection failed');
          setConnectionId(null);
        }
      } finally {
        polling = false;
      }
    };
    const timer = window.setInterval(check, 2500);
    void check();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [provider, connectionId, connected, load]);

  useEffect(() => {
    const message = (event: MessageEvent) => {
      if (
        event.origin !== new URL(API_URL, window.location.origin).origin ||
        event.source !== popup.current ||
        event.data?.type !== 'sfp-social-connected' ||
        event.data?.provider !== provider
      )
        return;
      if (!event.data.success) {
        setError(
          'Sign-in was cancelled or photo access was declined. Please connect again.',
        );
        setConnectionId(null);
        setConnected(false);
      }
    };
    window.addEventListener('message', message);
    return () => window.removeEventListener('message', message);
  }, [provider]);

  async function connect() {
    popup.current?.close();
    popup.current = window.open(
      'about:blank',
      'sfp-social-photo-login',
      'popup,width=620,height=760',
    );
    if (!popup.current) {
      setError('Allow pop-up windows to connect your account.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const result = await socialPhotos.connect(provider);
      if (!mounted.current) {
        popup.current?.close();
        return;
      }
      popup.current.location.href = result.url;
      setConnectionId(result.connectionId);
      setConnected(false);
    } catch (e) {
      popup.current?.close();
      setError(e instanceof Error ? e.message : 'Connection failed');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function disconnect() {
    if (connectionId) {
      try {
        await socialPhotos.disconnect(provider, connectionId);
      } catch {
        setError('Could not disconnect. Please try again.');
        return;
      }
    }
    onPickerOpenChange?.(false);
    popup.current?.close();
    setConnectionId(null);
    setConnected(false);
    setPhotos([]);
    setAfter(undefined);
  }

  return (
    <section className="space-y-4">
      <p className="text-sm text-slate-600">
        Connect {title} to choose a photo from your account. Only photos you
        select are copied into your gallery.
      </p>
      {provider === 'instagram' && (
        <p className="text-sm text-slate-600">
          Instagram currently supports professional (Business or Creator)
          accounts. For a personal account, upload a saved photo from your
          device.
        </p>
      )}
      {provider === 'google' && !connected && (
        <p className="text-sm text-slate-600">
          Sign in with Google to open the Drive Picker and select only the
          photos you want to import.
        </p>
      )}
      {connected && !checking && (
        <p role="status" className="text-sm text-emerald-700">
          {title} is connected (stays active for up to{' '}
          {provider === 'google' ? '24 hours' : '30 minutes'} across closing
          this window until you disconnect).
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {provider === 'google' && connected && connectionId ? (
          <>
            <button
              type="button"
              disabled={busy || checking}
              onClick={() => openDrivePicker(connectionId)}
              className="rounded-lg bg-[#1C75BC] px-4 py-2 text-white disabled:opacity-50"
            >
              {busy ? 'Please wait...' : 'Browse Google Drive'}
            </button>
            <button
              type="button"
              disabled={busy || checking}
              onClick={connect}
              className="rounded-lg border border-[#1C75BC] px-4 py-2 text-[#1C75BC] disabled:opacity-50"
            >
              Reconnect {title}
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy || checking}
            onClick={connect}
            className="rounded-lg bg-[#1C75BC] px-4 py-2 text-white disabled:opacity-50"
          >
            {checking
              ? 'Checking connection...'
              : busy
                ? 'Please wait...'
                : connected
                  ? `Reconnect ${title}`
                  : `Connect ${title}`}
          </button>
        )}
        {connectionId && (
          <button
            type="button"
            disabled={busy || checking}
            onClick={disconnect}
            className="rounded-lg border px-4 py-2 disabled:opacity-50"
          >
            Disconnect
          </button>
        )}
      </div>
      {connectionId && !connected && !error && (
        <p role="status" className="text-sm">
          Complete sign-in in the pop-up window. You can close and reconnect if
          you cancel.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {provider !== 'google' && connected && !photos.length && !busy && (
        <p>No accessible photos found. Check your account photo permissions.</p>
      )}
      {provider !== 'google' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {photos.map(photo => (
            <button
              type="button"
              key={photo.id}
              disabled={busy}
              onClick={() => select(photo.id)}
              className="aspect-square rounded-lg border overflow-hidden disabled:opacity-50"
              aria-label={`Import ${photo.caption.slice(0, 80)}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.thumbnail}
                alt={photo.caption.slice(0, 120)}
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            </button>
          ))}
        </div>
      )}
      {provider !== 'google' && after && (
        <button
          type="button"
          disabled={busy || !connectionId}
          onClick={() => connectionId && load(connectionId, after)}
          className="underline"
        >
          Load more photos
        </button>
      )}
    </section>
  );
}
