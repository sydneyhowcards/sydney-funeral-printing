"use client";

import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";

import { canAccessAdminPath, ROLE_GROUPS } from "@sfp/shared-types";
import { getApiUrl } from "@/lib/api-url";

export const CUSTOMER_TOKEN_KEY = "sfp-access-token";
export const CUSTOMER_REFRESH_TOKEN_KEY = "sfp-refresh-token";
export const ADMIN_TOKEN_KEY = "sfp-admin-access-token";
export const ADMIN_REFRESH_TOKEN_KEY = "sfp-admin-refresh-token";

interface UserPayload {
  id: string;
  role: string;
  email: string;
  name?: string;
}

interface AuthContextType {
  user: UserPayload | null;
  customerUser: UserPayload | null;
  adminUser: UserPayload | null;
  accessToken: string | null;
  adminAccessToken: string | null;
  customerAccessToken: string | null;
  isLoading: boolean;
  login: (token: string, refreshToken?: string) => void;
  adminLogin: (token: string, refreshToken?: string) => void;
  logout: () => void;
  adminLogout: () => void;
  getApiUrl: () => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [customerUser, setCustomerUser] = useState<UserPayload | null>(null);
  const [customerAccessToken, setCustomerAccessToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<UserPayload | null>(null);
  const [adminAccessToken, setAdminAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const parseJwt = (token: string) => {
    try {
      return JSON.parse(atob(token.split(".")[1]));
    } catch (e) {
      return null;
    }
  };

  useEffect(() => {
    const initAuth = () => {
      // 1. Initialize Customer Session (Strictly role === 'USER')
      const custToken = localStorage.getItem(CUSTOMER_TOKEN_KEY);
      if (custToken) {
        const decoded = parseJwt(custToken);
        if (decoded && decoded.exp * 1000 > Date.now()) {
          if (decoded.role === "USER") {
            setCustomerUser(decoded);
            setCustomerAccessToken(custToken);
          } else {
            // Legacy/erroneous admin token saved in customer storage -> remove it
            localStorage.removeItem(CUSTOMER_TOKEN_KEY);
            localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY);
            setCustomerUser(null);
            setCustomerAccessToken(null);

            // If admin token key was empty, migrate it cleanly to admin storage
            if (!localStorage.getItem(ADMIN_TOKEN_KEY)) {
              localStorage.setItem(ADMIN_TOKEN_KEY, custToken);
            }
          }
        } else {
          setCustomerUser(null);
          setCustomerAccessToken(null);
          localStorage.removeItem(CUSTOMER_TOKEN_KEY);
          localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY);
        }
      } else {
        setCustomerUser(null);
        setCustomerAccessToken(null);
      }

      // 2. Initialize Admin Session (Strictly admin/editor roles)
      const adminToken = localStorage.getItem(ADMIN_TOKEN_KEY);
      let currentAdmin: UserPayload | null = null;
      if (adminToken) {
        const decoded = parseJwt(adminToken);
        if (
          decoded &&
          decoded.exp * 1000 > Date.now() &&
          ROLE_GROUPS.designers.some((r) => r === decoded.role)
        ) {
          currentAdmin = decoded;
          setAdminUser(decoded);
          setAdminAccessToken(adminToken);
        } else {
          setAdminUser(null);
          setAdminAccessToken(null);
          localStorage.removeItem(ADMIN_TOKEN_KEY);
          localStorage.removeItem(ADMIN_REFRESH_TOKEN_KEY);
        }
      } else {
        setAdminUser(null);
        setAdminAccessToken(null);
      }

      setIsLoading(false);

      // 3. Route Protection Logic
      if (pathname.startsWith("/admin")) {
        // Admin portal routes
        if (pathname === "/admin/login") {
          // If already logged in as admin, redirect to admin dashboard
          if (currentAdmin && ROLE_GROUPS.designers.some((role) => role === currentAdmin.role)) {
            router.push(currentAdmin.role === "EDITOR" ? "/admin/add-design" : "/admin");
          }
          return;
        }

        // For all other /admin routes, strictly require valid admin session
        if (!currentAdmin) {
          router.push("/admin/login");
        } else if (!canAccessAdminPath(currentAdmin.role, pathname)) {
          router.push(currentAdmin.role === "EDITOR" ? "/admin/add-design" : "/admin/login");
        }
      }
    };

    initAuth();
  }, [pathname, router]);

  // Customer Login
  const login = (token: string, refreshToken?: string) => {
    const decoded = parseJwt(token);
    if (decoded && decoded.role === "USER") {
      setCustomerUser(decoded);
      setCustomerAccessToken(token);
      localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
      if (refreshToken) {
        localStorage.setItem(CUSTOMER_REFRESH_TOKEN_KEY, refreshToken);
      }
    }
  };

  // Admin Login
  const adminLogin = (token: string, refreshToken?: string) => {
    const decoded = parseJwt(token);
    if (decoded && ROLE_GROUPS.designers.some((r) => r === decoded.role)) {
      setAdminUser(decoded);
      setAdminAccessToken(token);
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
      if (refreshToken) {
        localStorage.setItem(ADMIN_REFRESH_TOKEN_KEY, refreshToken);
      }
    }
  };

  // Customer Logout
  const logout = () => {
    if (pathname.startsWith("/admin")) {
      adminLogout();
      return;
    }
    setCustomerUser(null);
    setCustomerAccessToken(null);
    localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY);
    router.push("/login");
  };

  // Admin Logout
  const adminLogout = () => {
    setAdminUser(null);
    setAdminAccessToken(null);
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_REFRESH_TOKEN_KEY);
    localStorage.removeItem("sfp-current-admin");
    router.push("/admin/login");
  };

  // Context-aware user and accessToken
  // When inside /admin, 'user' resolves to adminUser. Outside /admin, 'user' resolves to customerUser.
  const activeUser = useMemo(() => {
    if (pathname.startsWith("/admin")) {
      return adminUser;
    }
    return customerUser;
  }, [pathname, adminUser, customerUser]);

  const activeAccessToken = useMemo(() => {
    if (pathname.startsWith("/admin")) {
      return adminAccessToken;
    }
    return customerAccessToken;
  }, [pathname, adminAccessToken, customerAccessToken]);

  return (
    <AuthContext.Provider
      value={{
        user: activeUser,
        customerUser,
        adminUser,
        accessToken: activeAccessToken,
        adminAccessToken,
        customerAccessToken,
        isLoading,
        login,
        adminLogin,
        logout,
        adminLogout,
        getApiUrl,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
