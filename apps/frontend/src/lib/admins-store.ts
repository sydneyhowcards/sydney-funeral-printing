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
  const token = typeof window !== 'undefined' ? (localStorage.getItem('sfp-admin-access-token') || localStorage.getItem('sfp-access-token')) : '';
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

export function getCurrentAdmin(): AdminUser {
  if (typeof window === "undefined") {
    return {
      _id: "admin-1",
      id: "admin-1",
      name: "Adnan Mahmud",
      email: "adnan@sydneyfuneralprinting.com.au",
      role: "Super Admin",
      status: "Active",
      createdAt: "2026-01-10T08:30:00.000Z",
    };
  }
  const stored = localStorage.getItem("sfp-current-admin");
  if (stored) {
    try {
      return JSON.parse(stored) as AdminUser;
    } catch (e) {}
  }
  
  // Try to parse from sfp-auth if exists
  try {
    const authStorage = localStorage.getItem('sfp-auth');
    if (authStorage) {
      const parsed = JSON.parse(authStorage);
      if (parsed.state?.user) {
        const u = parsed.state.user;
        const mappedRole = u.role === 'SUPER_ADMIN' ? 'Super Admin' : u.role === 'ADMIN' ? 'Admin' : 'Editor';
        return {
          _id: u._id,
          id: u._id,
          name: u.name,
          email: u.email,
          role: mappedRole,
          status: 'Active',
          createdAt: u.createdAt || new Date().toISOString(),
        };
      }
    }
  } catch (e) {}

  return {
    _id: "admin-1",
    id: "admin-1",
    name: "Adnan Mahmud",
    email: "adnan@sydneyfuneralprinting.com.au",
    role: "Super Admin",
    status: "Active",
    createdAt: "2026-01-10T08:30:00.000Z",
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
