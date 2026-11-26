"use client";

import { useEffect, useState } from "react";
import {
  getCurrentAdmin,
  getAdminProfile,
  updateAdminProfile,
  updateCurrentAdmin,
  changeAdminPassword,
  type AdminUser,
} from "@/lib/admins-store";
import {
  IconSettings,
  IconUser,
  IconMail,
  IconLock,
  IconCheck,
  IconAlertCircle,
  IconShieldCheck,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function SettingsPage() {
  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Feedback alerts
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const fallback = getCurrentAdmin();
    const timer = setTimeout(() => {
      setCurrentAdmin(fallback);
      setName(fallback.name);
      setEmail(fallback.email);
    }, 0);

    getAdminProfile().then((profile) => {
      if (!profile) return;
      const mappedRole =
        profile.role === "SUPER_ADMIN"
          ? "Super Admin"
          : profile.role === "EDITOR"
            ? "Editor"
            : "Admin";
      const updated = updateCurrentAdmin({
        name: profile.name || fallback.name,
        email: profile.email || fallback.email,
        role: mappedRole,
      });
      setCurrentAdmin(updated);
      setName(updated.name);
      setEmail(updated.email);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!name.trim()) {
      setErrorMessage("Full Name is required.");
      return;
    }

    if (password || confirmPassword || currentPassword) {
      if (!currentPassword) {
        setErrorMessage("Please enter your current password to set a new password.");
        return;
      }
      if (password.length < 8) {
        setErrorMessage("New password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage("New passwords do not match.");
        return;
      }
    }

    setSaving(true);
    try {
      const profile = await updateAdminProfile({ name: name.trim() });
      const updated = updateCurrentAdmin({
        name: profile?.name || name.trim(),
        email: profile?.email || email,
      });

      if (password) {
        await changeAdminPassword({
          currentPassword,
          newPassword: password,
          confirmPassword,
        });
        setCurrentPassword("");
        setPassword("");
        setConfirmPassword("");
      }

      setCurrentAdmin(updated);
      setSuccessMessage("Profile settings saved.");

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("sfp-admin-updated"));
      }

      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || "Failed to update profile settings.");
    } finally {
      setSaving(false);
    }
  };

  if (!currentAdmin) {
    return (
      <div className="flex-1 p-6 md:p-8 bg-[#E8F1F8] min-h-screen text-slate-800 flex items-center justify-center">
        <div className="text-slate-400 font-bold uppercase tracking-wider text-sm animate-pulse">
          Loading Admin Settings...
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 md:p-8 space-y-8 bg-[#E8F1F8] min-h-screen text-slate-800">
      {/* Header section */}
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight leading-none uppercase">
          Portal Settings
        </h1>
        <p className="text-slate-500 text-sm mt-2 font-medium">
          Manage your personal administrator profile, credentials, and notification options.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left column: Admin card */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xl space-y-6 flex flex-col items-center text-center h-fit">
          <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-black text-3xl tracking-wide text-white shadow-lg">
            {name ? name.split(" ").map(n => n[0]).slice(0,2).join("").toUpperCase() : "AD"}
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-800 leading-tight">{currentAdmin.name}</h2>
            <div className="text-xs text-slate-400 font-bold tracking-wider uppercase mt-1">{currentAdmin.role}</div>
          </div>
          
          <div className="w-full bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-3.5 text-left">
            <div>
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Account Email</span>
              <div className="text-xs font-semibold text-slate-700 mt-0.5 flex items-center gap-1.5">
                <IconMail className="w-4 h-4 text-slate-400" />
                <span>{currentAdmin.email}</span>
              </div>
            </div>
            <div>
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Access Status</span>
              <div className="text-xs font-semibold text-slate-700 mt-0.5 flex items-center gap-1.5">
                <IconShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="text-emerald-700 font-bold uppercase tracking-wider">Active Authorized</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Settings Form */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden">
          <div className="p-6 border-b border-slate-100 bg-slate-50/20">
            <h3 className="text-lg font-black text-slate-900 uppercase flex items-center gap-2">
              <IconSettings className="w-5 h-5 text-indigo-600" />
              <span>Update Profile</span>
            </h3>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-1">
              Modify account attributes and update credential password
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="p-6 space-y-6">
              {/* Success Notification Alert */}
              {successMessage && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-3 shadow-md animate-in fade-in duration-300">
                  <IconCheck className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wide">{successMessage}</span>
                </div>
              )}

              {/* Error Notification Alert */}
              {errorMessage && (
                <div className="bg-rose-50 border border-rose-100 text-rose-800 p-4 rounded-2xl flex items-center gap-3 shadow-md animate-in fade-in duration-300">
                  <IconAlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wide">{errorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Full Name */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <IconUser className="w-3.5 h-3.5" />
                    <span>Full Name</span>
                  </label>
                  <Input 
                    type="text" 
                    placeholder="E.g., Adnan Mahmud" 
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 border-slate-200 bg-slate-50/50 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:border-transparent text-sm"
                  />
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <IconMail className="w-3.5 h-3.5" />
                    <span>Email Address</span>
                  </label>
                  <Input
                    type="email"
                    readOnly
                    disabled
                    value={email}
                    className="h-11 border-slate-200 bg-slate-100 rounded-xl text-sm text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-6 space-y-4">
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Change Password</h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Current Password */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <IconLock className="w-3.5 h-3.5" />
                      <span>Current Password</span>
                    </label>
                    <Input
                      type="password"
                      placeholder="Current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="h-11 border-slate-200 bg-slate-50/50 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:border-transparent text-sm"
                    />
                  </div>

                  {/* New Password */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <IconLock className="w-3.5 h-3.5" />
                      <span>New Password</span>
                    </label>
                    <Input
                      type="password"
                      placeholder="Minimum 8 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 border-slate-200 bg-slate-50/50 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:border-transparent text-sm"
                    />
                  </div>

                  {/* Confirm Password */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <IconLock className="w-3.5 h-3.5" />
                      <span>Confirm New Password</span>
                    </label>
                    <Input
                      type="password"
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-11 border-slate-200 bg-slate-50/50 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:border-transparent text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Form Actions */}
            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end">
              <Button
                type="submit"
                disabled={saving}
                className="bg-indigo-600 hover:bg-indigo-700 text-xs font-bold uppercase tracking-wider rounded-xl py-5 px-6 shadow-md disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
