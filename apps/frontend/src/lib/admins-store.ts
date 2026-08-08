"use client";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'Super Admin' | 'Admin' | 'Editor';
  status: 'Active' | 'Inactive';
  createdAt: string;
}

const STORAGE_KEY = "sfp-admins";

const DEFAULT_ADMINS: AdminUser[] = [
  {
    id: "admin-1",
    name: "Adnan Mahmud",
    email: "adnan@sydneyfuneralprinting.com.au",
    role: "Super Admin",
    status: "Active",
    createdAt: "2026-01-10T08:30:00.000Z",
  },
  {
    id: "admin-2",
    name: "Sarah Connor",
    email: "sarah@sydneyfuneralprinting.com.au",
    role: "Editor",
    status: "Active",
    createdAt: "2026-02-15T14:45:00.000Z",
  },
  {
    id: "admin-3",
    name: "John Doe",
    email: "john@sydneyfuneralprinting.com.au",
    role: "Admin",
    status: "Inactive",
    createdAt: "2026-04-01T09:15:00.000Z",
  },
];

export function getAdmins(): AdminUser[] {
  if (typeof window === "undefined") {
    return DEFAULT_ADMINS;
  }
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_ADMINS));
    return DEFAULT_ADMINS;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    console.error("Failed to parse admins store", e);
    return DEFAULT_ADMINS;
  }
}

export function saveAdmins(admins: AdminUser[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(admins));
}

export function addAdmin(adminData: Omit<AdminUser, "id" | "createdAt">): AdminUser {
  const admins = getAdmins();
  const newAdmin: AdminUser = {
    ...adminData,
    id: `admin-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  admins.push(newAdmin);
  saveAdmins(admins);
  return newAdmin;
}

export function updateAdmin(id: string, adminData: Partial<Omit<AdminUser, "id" | "createdAt">>): AdminUser | null {
  const admins = getAdmins();
  const idx = admins.findIndex((a) => a.id === id);
  if (idx === -1) return null;

  admins[idx] = {
    ...admins[idx],
    ...adminData,
  };
  saveAdmins(admins);
  return admins[idx];
}

export function deleteAdmin(id: string): boolean {
  const admins = getAdmins();
  const filtered = admins.filter((a) => a.id !== id);
  if (filtered.length === admins.length) return false;
  saveAdmins(filtered);
  return true;
}

export function getCurrentAdmin(): AdminUser {
  if (typeof window === "undefined") {
    return DEFAULT_ADMINS[0];
  }
  const stored = localStorage.getItem("sfp-current-admin");
  if (!stored) {
    const admins = getAdmins();
    const defaultAdmin = admins[0] || DEFAULT_ADMINS[0];
    localStorage.setItem("sfp-current-admin", JSON.stringify(defaultAdmin));
    return defaultAdmin;
  }
  try {
    const parsed = JSON.parse(stored) as AdminUser;
    const admins = getAdmins();
    const latest = admins.find(a => a.id === parsed.id);
    return latest || parsed;
  } catch (e) {
    return DEFAULT_ADMINS[0];
  }
}

export function updateCurrentAdmin(adminData: Partial<Omit<AdminUser, "id" | "createdAt">>): AdminUser {
  const current = getCurrentAdmin();
  const updated = updateAdmin(current.id, adminData);
  const result = updated || { ...current, ...adminData };
  if (typeof window !== "undefined") {
    localStorage.setItem("sfp-current-admin", JSON.stringify(result));
  }
  return result;
}
