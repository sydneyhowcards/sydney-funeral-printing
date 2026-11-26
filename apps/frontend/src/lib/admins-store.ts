import { handleApiResponse } from "./api-client";
import { ADMIN_TOKEN_KEY, decodeJwtPayload, getAdminAuthToken } from "./auth-token";
import { API_URL } from "./categories-store";

export interface AdminUser {
  _id: string; // Updated from id to _id for MongoDB compatibility
  id?: string;
  name: string;
  email: string;
  role: 'Super Admin' | 'Admin' | 'Editor' | 'SUPER_ADMIN' | 'ADMIN' | 'EDITOR';
  status: 'Active' | 'Inactive' | 'active' | 'inactive' | 'delete';
  createdAt: string;
  password?: string;
}

// Helper to get auth token
const getAuthHeaders = () => {
  const token = getAdminAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

export async function getAdmins(): Promise<AdminUser[]> {
  try {
    const res = await fetch(`${API_URL}/admins`, {
      headers: getAuthHeaders(),
    });
    const result = await res.json();
    if (result.success) {
      return result.data.map((user: any) => ({
        ...user,
        id: user._id,
        role: user.role === 'SUPER_ADMIN' ? 'Super Admin' : user.role === 'ADMIN' ? 'Admin' : 'Editor',
        status: user.status === 'active' ? 'Active' : 'Inactive',
      }));
    }
    return [];
  } catch (error) {
    console.error("Failed to fetch admins", error);
    return [];
  }
}

export async function addAdmin(adminData: Partial<AdminUser>): Promise<AdminUser | null> {
  try {
    // Map frontend roles/status to backend expectations
    const payload = {
      ...adminData,
      role: adminData.role === 'Super Admin' ? 'SUPER_ADMIN' : adminData.role === 'Admin' ? 'ADMIN' : 'EDITOR',
      status: adminData.status === 'Active' ? 'active' : 'inactive',
    };

    const res = await fetch(`${API_URL}/admins`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const result = await res.json();
    if (result.success) {
      return result.data;
    }
    console.error(result.message);
    return null;
  } catch (error) {
    console.error("Failed to create admin", error);
    return null;
  }
}

export async function updateAdmin(id: string, adminData: Partial<AdminUser>): Promise<AdminUser | null> {
  try {
    // Map frontend roles/status to backend expectations
    const payload: any = { ...adminData };
    if (payload.role) {
      payload.role = payload.role === 'Super Admin' ? 'SUPER_ADMIN' : payload.role === 'Admin' ? 'ADMIN' : 'EDITOR';
    }
    if (payload.status) {
      payload.status = payload.status === 'Active' ? 'active' : 'inactive';
    }

    const res = await fetch(`${API_URL}/admins/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const result = await res.json();
    if (result.success) {
      return result.data;
    }
    return null;
  } catch (error) {
    console.error("Failed to update admin", error);
    return null;
  }
}

export async function deleteAdmin(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/admins/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const result = await res.json();
    return result.success;
  } catch (error) {
    console.error("Failed to delete admin", error);
    return false;
  }
}

export async function getAdminProfile(): Promise<{ name: string; email: string; role: string } | null> {
  try {
    const res = await fetch(`${API_URL}/user/profile`, {
      headers: getAuthHeaders(),
      cache: "no-store",
    });
    const result = await handleApiResponse(res);
    if (result?.success && result.data) {
      return result.data;
    }
    return null;
  } catch (error) {
    console.error("Failed to load admin profile:", error);
    return null;
  }
}

export async function updateAdminProfile(data: { name: string }): Promise<{ name: string; email: string; role: string }> {
  const token = getAdminAuthToken();
  const formData = new FormData();
  formData.append("data", JSON.stringify({ name: data.name.trim() }));

  const res = await fetch(`${API_URL}/user/profile`, {
    method: "PATCH",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const result = await handleApiResponse(res);
  if (!res.ok || !result?.success) {
    throw new Error(result?.message || "Failed to update profile");
  }
  return result.data;
}

export async function changeAdminPassword(payload: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<void> {
  const res = await fetch(`${API_URL}/auth/change-password`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const result = await handleApiResponse(res);
  if (!res.ok || !result?.success) {
    throw new Error(result?.message || "Failed to change password");
  }
}

export function getCurrentAdmin(): AdminUser {
  if (typeof window === "undefined") {
    return {
      _id: "",
      id: "",
      name: "",
      email: "",
      role: "Admin",
      status: "Active",
      createdAt: "",
    };
  }
  const stored = localStorage.getItem("sfp-current-admin");
  if (stored) {
    try {
      return JSON.parse(stored) as AdminUser;
    } catch {}
  }

  const token = localStorage.getItem(ADMIN_TOKEN_KEY);
  const decoded = token ? decodeJwtPayload<Record<string, any>>(token) : null;
  if (decoded?.email) {
    const roleMap: Record<string, AdminUser["role"]> = {
      SUPER_ADMIN: "Super Admin",
      ADMIN: "Admin",
      EDITOR: "Editor",
    };
    return {
      _id: decoded.id || "",
      id: decoded.id || "",
      name: decoded.name || decoded.email.split("@")[0] || "Admin",
      email: decoded.email,
      role: roleMap[decoded.role] || "Admin",
      status: "Active",
      createdAt: "",
    };
  }

  return {
    _id: "",
    id: "",
    name: "",
    email: "",
    role: "Admin",
    status: "Active",
    createdAt: "",
  };
}

export function updateCurrentAdmin(adminData: Partial<AdminUser>): AdminUser {
  const current = getCurrentAdmin();
  const result = { ...current, ...adminData };
  if (typeof window !== "undefined") {
    localStorage.setItem("sfp-current-admin", JSON.stringify(result));
  }
  return result as AdminUser;
}
