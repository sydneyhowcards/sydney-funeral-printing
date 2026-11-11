"use client";

import React, { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { canAccessAdminPath } from "@sfp/shared-types";
import { useAuth } from "@/context/AuthContext";
import { buildLoginRedirectUrl, getRelativeUrl } from "@/lib/auth-redirect";

function AuthLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#E8F1F8]">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">
          Checking session…
        </p>
      </div>
    </div>
  );
}

function RequireCustomerAuthInner({ children }: { children: React.ReactNode }) {
  const { customerUser, isLoading, isLoggingOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = getRelativeUrl(pathname, searchParams);

  useEffect(() => {
    if (!isLoading && !customerUser && !isLoggingOut) {
      router.replace(buildLoginRedirectUrl(currentUrl, "/login"));
    }
  }, [isLoading, customerUser, isLoggingOut, router, currentUrl]);

  if (isLoading || !customerUser) {
    return <AuthLoadingFallback />;
  }

  return <>{children}</>;
}

/**
 * Gates customer-only routes (such as /editor, /my-designs, /cart, /checkout,
 * and /profile). Unauthenticated visitors are redirected to /login with their
 * full original URL preserved in `?redirect=...`.
 */
export function RequireCustomerAuth({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AuthLoadingFallback />}>
      <RequireCustomerAuthInner>{children}</RequireCustomerAuthInner>
    </Suspense>
  );
}

function RequireAdminAuthInner({ children }: { children: React.ReactNode }) {
  const { adminUser, isLoading, isLoggingOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = getRelativeUrl(pathname, searchParams);
  const hasAccess = Boolean(adminUser && canAccessAdminPath(adminUser.role, pathname));

  useEffect(() => {
    if (isLoading || isLoggingOut) return;
    if (!adminUser) {
      router.replace(buildLoginRedirectUrl(currentUrl, "/admin/login"));
    } else if (!canAccessAdminPath(adminUser.role, pathname)) {
      router.replace(adminUser.role === "EDITOR" ? "/admin/add-design" : "/admin/login");
    }
  }, [isLoading, isLoggingOut, adminUser, pathname, currentUrl, router]);

  if (isLoading || !hasAccess) {
    return <AuthLoadingFallback />;
  }

  return <>{children}</>;
}

/**
 * Prevents unauthenticated flashes on admin pages and preserves the requested
 * `/admin/...` destination on `/admin/login?redirect=...`.
 */
export function RequireAdminAuth({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AuthLoadingFallback />}>
      <RequireAdminAuthInner>{children}</RequireAdminAuthInner>
    </Suspense>
  );
}
