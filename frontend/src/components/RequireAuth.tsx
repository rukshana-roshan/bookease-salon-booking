"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import type { Role } from "@/lib/types";
import { Spinner } from "./ui";
import { currentPath } from "@/lib/url";

/**
 * Client-side guard for pages that need a login.
 * This is only for user experience. The real protection is on the API,
 * which checks the JWT and role on every request.
 */
export function RequireAuth({ role, children }: { role?: Role; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(currentPath())}`);
    } else if (role && user.role !== role) {
      router.replace("/");
    }
  }, [user, loading, role, router]);

  if (loading || !user || (role && user.role !== role)) {
    return <Spinner />;
  }
  return <>{children}</>;
}
