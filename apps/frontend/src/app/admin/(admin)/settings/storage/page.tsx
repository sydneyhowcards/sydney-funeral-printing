"use client";

import React, { useEffect, useState } from "react";
import { getSettings, updateSettings, StorageSettings } from "@/lib/media-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

/**
 * Stored credentials are never sent back to the browser — GET /settings returns
 * `has*` flags instead. An empty box therefore does not mean "no credential", so
 * the placeholder has to say so, and a blank field on save is treated by the
 * backend as "keep the stored value".
 */
const secretPlaceholder = (isSet?: boolean, last4?: string): string => {
  if (!isSet) return "Not configured";
  return last4
    ? `Saved (…${last4}) — leave blank to keep`
    : "Saved — leave blank to keep";
};

export default function StorageSettingsPage() {
  const [settings, setSettings] = useState<StorageSettings>({ activeStorageProvider: "local" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const data = await getSettings();
      setSettings(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      toast.error("Failed to load settings: " + msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(fetchSettings);
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      // The response is the masked view, so adopt it as the new state — that
      // clears the plaintext secrets out of React state and refreshes the
      // has*/last4 indicators in one step.
      const saved = await updateSettings(settings);
      setSettings(saved);
      toast.success("Storage settings saved successfully!");
    } catch (e: any) {
      toast.error("Failed to save: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Storage Settings</h1>
        <p className="text-muted-foreground mt-2">Configure where uploaded images are saved.</p>
      </div>

      <div className="space-y-6 bg-card p-6 rounded-lg border">
        <div className="space-y-2">
          <Label htmlFor="activeStorageProvider" className="text-base font-semibold">Active Storage Provider</Label>
          <select
            id="activeStorageProvider"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            value={settings.activeStorageProvider}
            onChange={(e) => setSettings({ ...settings, activeStorageProvider: e.target.value })}
          >
            <option value="local">Local Storage (Current Server)</option>
            <option value="imgbb">ImageBB</option>
            <option value="s3">AWS S3</option>
            <option value="r2">Cloudflare R2</option>
          </select>
        </div>

        {settings.activeStorageProvider === 'imgbb' && (
          <div className="space-y-4 pt-4 border-t">
            <h3 className="font-semibold">ImageBB Configuration</h3>
            <div className="space-y-2">
              <Label htmlFor="imgbbApiKey">API Key</Label>
              <Input
                id="imgbbApiKey"
                type="password"
                placeholder={secretPlaceholder(settings.imgbbConfig?.hasApiKey)}
                value={settings.imgbbConfig?.apiKey || ""}
                onChange={(e) => setSettings({
                  ...settings,
                  imgbbConfig: { ...settings.imgbbConfig, apiKey: e.target.value }
                })}
              />
            </div>
          </div>
        )}

        {settings.activeStorageProvider === 's3' && (
          <div className="space-y-4 pt-4 border-t">
            <h3 className="font-semibold">AWS S3 Configuration</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Bucket Name</Label>
                <Input
                  value={settings.s3Config?.bucket || ""}
                  onChange={(e) => setSettings({
                    ...settings,
                    s3Config: { ...settings.s3Config, bucket: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label>Region</Label>
                <Input
                  value={settings.s3Config?.region || ""}
                  onChange={(e) => setSettings({
                    ...settings,
                    s3Config: { ...settings.s3Config, region: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label>Access Key ID</Label>
                <Input
                  type="password"
                  placeholder={secretPlaceholder(settings.s3Config?.hasAccessKeyId, settings.s3Config?.accessKeyIdLast4)}
                  value={settings.s3Config?.accessKeyId || ""}
                  onChange={(e) => setSettings({
                    ...settings,
                    s3Config: { ...settings.s3Config, accessKeyId: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label>Secret Access Key</Label>
                <Input
                  type="password"
                  placeholder={secretPlaceholder(settings.s3Config?.hasSecretAccessKey)}
                  value={settings.s3Config?.secretAccessKey || ""}
                  onChange={(e) => setSettings({
                    ...settings,
                    s3Config: { ...settings.s3Config, secretAccessKey: e.target.value }
                  })}
                />
              </div>
            </div>
          </div>
        )}

        {settings.activeStorageProvider === 'r2' && (
          <div className="space-y-4 pt-4 border-t">
            <h3 className="font-semibold">Cloudflare R2 Configuration</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label>Public delivery URL</Label>
                <Input type="url" placeholder="https://media.example.com"
                  value={settings.r2Config?.publicBaseUrl || ""}
                  onChange={(e) => setSettings({ ...settings, r2Config: { ...settings.r2Config, publicBaseUrl: e.target.value } })} />
              </div>
              <div className="space-y-2">
                <Label>Account ID</Label>
                <Input
                  value={settings.r2Config?.accountId || ""}
                  onChange={(e) => setSettings({
                    ...settings,
                    r2Config: { ...settings.r2Config, accountId: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label>Bucket Name</Label>
                <Input
                  value={settings.r2Config?.bucket || ""}
                  onChange={(e) => setSettings({
                    ...settings,
                    r2Config: { ...settings.r2Config, bucket: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label>Access Key ID</Label>
                <Input
                  type="password"
                  placeholder={secretPlaceholder(settings.r2Config?.hasAccessKeyId, settings.r2Config?.accessKeyIdLast4)}
                  value={settings.r2Config?.accessKeyId || ""}
                  onChange={(e) => setSettings({
                    ...settings,
                    r2Config: { ...settings.r2Config, accessKeyId: e.target.value }
                  })}
                />
              </div>
              <div className="space-y-2">
                <Label>Secret Access Key</Label>
                <Input
                  type="password"
                  placeholder={secretPlaceholder(settings.r2Config?.hasSecretAccessKey)}
                  value={settings.r2Config?.secretAccessKey || ""}
                  onChange={(e) => setSettings({
                    ...settings,
                    r2Config: { ...settings.r2Config, secretAccessKey: e.target.value }
                  })}
                />
              </div>
            </div>
          </div>
        )}

        {settings.activeStorageProvider === 'local' && (
          <div className="pt-4 border-t text-sm text-muted-foreground">
            Images will be saved to the <code>/uploads</code> directory on the backend server.
          </div>
        )}

        <div className="pt-6">
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Settings
          </Button>
        </div>
      </div>
    </div>
  );
}
