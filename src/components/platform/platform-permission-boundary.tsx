"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/features/authentication/auth-provider";

export function PlatformPermissionBoundary({
  requiredPermissions,
  allowGlobalAdministrator = false,
  children,
}: {
  requiredPermissions: string[];
  allowGlobalAdministrator?: boolean;
  children: ReactNode;
}) {
  const { user, status } = useAuth();

  if (status === "loading") {
    return (
      <main className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
        <p className="text-sm text-slate-500">Checking platform access…</p>
      </main>
    );
  }

  const permissions = user?.platformPermissions ?? [];
  const isGlobalAdministrator = user?.platformRoles.includes("Global Administrator") ?? false;
  const allowed = (allowGlobalAdministrator && isGlobalAdministrator)
    || requiredPermissions.every((permission) => permissions.includes(permission));

  if (!allowed) {
    return (
      <main className="mx-auto flex min-h-[50vh] max-w-2xl flex-col items-start justify-center px-6 py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Platform Administration</p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-950">This module is not available</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Your current platform appointment does not include every permission required for this module.
          Access is based on the effective permissions resolved by AssetPass, not on a role title or a manually entered URL.
        </p>
        <Link href="/platform/overview" className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900">
          Return to platform overview
        </Link>
      </main>
    );
  }

  return <>{children}</>;
}
