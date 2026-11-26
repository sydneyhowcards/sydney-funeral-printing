"use client";

import React, { createContext, useContext, useEffect, useState, useMemo, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";

import { canAccessAdminPath, ROLE_GROUPS } from "@sfp/shared-types";
import { getApiUrl } from "@/lib/api-url";
import { buildLoginRedirectUrl, getCurrentBrowserUrl, getSafeRedirectUrl } from "@/lib/auth-redirect";
import {
  ADMIN_REFRESH_TOKEN_KEY,
  ADMIN_TOKEN_KEY,
  CUSTOMER_REFRESH_TOKEN_KEY,
  CUSTOMER_TOKEN_KEY,
  decodeJwtPayload,
} from "@/lib/auth-token";

export {
  CUSTOMER_TOKEN_KEY,
  CUSTOMER_REFRESH_TOKEN_KEY,
  ADMIN_TOKEN_KEY,
  ADMIN_REFRESH_TOKEN_KEY,
};
export const PROFILE_COMPLETION_CHECK_KEY = "sfp-check-profile-completion";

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
  isLoggingOut: boolean;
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
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isLoggingOutRef = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  const parseJwt = (token: string) => decodeJwtPayload<any>(token);

  useEffect(() => {
    const initAuth = () => {
      if (pathname === "/login" || pathname === "/admin/login") {
        isLoggingOutRef.current = false;
        setIsLoggingOut(false);
      }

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
            const legacyRefresh = localStorage.getItem(CUSTOMER_REFRESH_TOKEN_KEY);
            localStorage.removeItem(CUSTOMER_TOKEN_KEY);
            localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY);
            setCustomerUser(null);
            setCustomerAccessToken(null);

            // If admin token key was empty, migrate it cleanly to admin storage
            if (!localStorage.getItem(ADMIN_TOKEN_KEY)) {
              localStorage.setItem(ADMIN_TOKEN_KEY, custToken);
              if (legacyRefresh && !localStorage.getItem(ADMIN_REFRESH_TOKEN_KEY)) {
                localStorage.setItem(ADMIN_REFRESH_TOKEN_KEY, legacyRefresh);
              }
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
          // If already logged in as admin, redirect to requested admin page or dashboard
          if (currentAdmin && ROLE_GROUPS.designers.some((role) => role === currentAdmin.role)) {
            const defaultTarget = currentAdmin.role === "EDITOR" ? "/admin/add-design" : "/admin";
            const rawRedirect =
              typeof window !== "undefined"
                ? new URLSearchParams(window.location.search).get("redirect")
                : null;
            const candidate = getSafeRedirectUrl(rawRedirect, defaultTarget, { portal: "admin" });
            const destination = canAccessAdminPath(currentAdmin.role, candidate) ? candidate : defaultTarget;
            router.replace(destination);
          }
          return;
        }

        // For all other /admin routes, strictly require valid admin session
        if (!currentAdmin) {
          if (!isLoggingOutRef.current) {
            router.replace(buildLoginRedirectUrl(getCurrentBrowserUrl(), "/admin/login"));
          }
        } else if (!canAccessAdminPath(currentAdmin.role, pathname)) {
          router.replace(currentAdmin.role === "EDITOR" ? "/admin/add-design" : "/admin/login");
        }
      }
    };

    initAuth();
  }, [pathname, router]);

  // Customer Login
  const login = (token: string, refreshToken?: string) => {
    const decoded = parseJwt(token);
    if (decoded && decoded.role === "USER") {
      isLoggingOutRef.current = false;
      setIsLoggingOut(false);
      setCustomerUser(decoded);
      setCustomerAccessToken(token);
      localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
      if (refreshToken) {
        localStorage.setItem(CUSTOMER_REFRESH_TOKEN_KEY, refreshToken);
      }
      if (typeof window !== "undefined") {
        sessionStorage.setItem(PROFILE_COMPLETION_CHECK_KEY, "true");
      }
    }
  };

  // Admin Login
  const adminLogin = (token: string, refreshToken?: string) => {
    const decoded = parseJwt(token);
    if (decoded && ROLE_GROUPS.designers.some((r) => r === decoded.role)) {
      isLoggingOutRef.current = false;
      setIsLoggingOut(false);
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
    isLoggingOutRef.current = true;
    setIsLoggingOut(true);
    setCustomerUser(null);
    setCustomerAccessToken(null);
    localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY);
    router.push("/login");
  };

  // Admin Logout
  const adminLogout = () => {
    isLoggingOutRef.current = true;
    setIsLoggingOut(true);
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
        isLoggingOut,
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
