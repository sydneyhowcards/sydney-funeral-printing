"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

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

    const getApiUrl = () => {
    if (typeof window !== "undefined") {
      const hostname = window.location.hostname;
      const protocol = window.location.protocol;
      if (hostname === 'adnan5000.binarybards.online') {
        return 'https://adnan5001.binarybards.online/api/v1';
      }
      if (hostname === '10.10.26.177') {
        return `${protocol}//10.10.26.177:5001/api/v1`;
      }
      if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return `${protocol}//${hostname}:5001/api/v1`;
      }
    }
    if (process.env.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL.includes('trycloudflare.com')) {
      return process.env.NEXT_PUBLIC_API_URL;
    }
    return "http://localhost:5001/api/v1";
  };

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
        if (decoded) {
          currentUser = decoded;
          setUser(decoded);
          setAccessToken(token);
        } else {
          // Invalid token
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
          if (currentUser && (currentUser.role === "SUPER_ADMIN" || currentUser.role === "ADMIN")) {
            router.push("/admin");
          }
          return;
        }

        // For other /admin routes, require admin role
        if (!currentUser) {
          router.push("/admin/login");
        } else if (currentUser.role !== "SUPER_ADMIN" && currentUser.role !== "ADMIN") {
          // Non-admin user trying to access admin routes
          router.push("/");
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
