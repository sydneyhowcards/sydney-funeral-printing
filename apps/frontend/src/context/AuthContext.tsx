"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

import { canAccessAdminPath, ROLE_GROUPS } from "@sfp/shared-types";
import { getApiUrl } from "@/lib/api-url";

interface UserPayload {
  id: string;
  role: string;
  email: string;
  name?: string;
}

interface AuthContextType {
  user: UserPayload | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (token: string, refreshToken?: string) => void;
  logout: () => void;
  getApiUrl: () => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPayload | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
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
      const token = localStorage.getItem("sfp-access-token");
      let currentUser = null;
      if (token) {
        const decoded = parseJwt(token);
        if (decoded && decoded.exp * 1000 > Date.now()) {
          currentUser = decoded;
          setUser(decoded);
          setAccessToken(token);
        } else {
          // Invalid or expired token
          setUser(null);
          setAccessToken(null);
          localStorage.removeItem("sfp-access-token");
          localStorage.removeItem("sfp-refresh-token");
        }
      }
      setIsLoading(false);

      // Route Protection Logic
      if (pathname.startsWith("/admin")) {
        // Allow access to /admin/login for everyone (so they can log in)
        if (pathname === "/admin/login") {
          // If already logged in as admin, redirect to admin dashboard
          if (currentUser && ROLE_GROUPS.designers.some(role => role === currentUser.role)) {
            router.push(currentUser.role === "EDITOR" ? "/admin/add-design" : "/admin");
          }
          return;
        }

        // For other /admin routes, require admin role
        if (!currentUser) {
          router.push("/admin/login");
        } else if (!canAccessAdminPath(currentUser.role, pathname)) {
          // Non-admin user trying to access admin routes
          router.push(currentUser.role === "EDITOR" ? "/admin/add-design" : "/");
        }
      }
    };

    initAuth();
  }, [pathname, router]);

  const login = (token: string, refreshToken?: string) => {
    const decoded = parseJwt(token);
    if (decoded) {
      setUser(decoded);
      setAccessToken(token);
      localStorage.setItem("sfp-access-token", token);
      if (refreshToken) {
        localStorage.setItem("sfp-refresh-token", refreshToken);
      }
    }
  };

  const logout = () => {
    setUser(null);
    setAccessToken(null);
    localStorage.removeItem("sfp-access-token");
    localStorage.removeItem("sfp-refresh-token");
    router.push("/login");
  };

  return (
    <AuthContext.Provider value={{ user, accessToken, isLoading, login, logout, getApiUrl }}>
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
