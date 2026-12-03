"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AssetPassBrand } from "@/components/shared/assetpass-brand";
import { WorkspaceContextSwitcher } from "@/components/shared/workspace-context-switcher";
import { WorkspaceNavigation } from "@/components/shared/workspace-navigation";
import { WorkspaceNavigationDrawer } from "@/components/shared/workspace-navigation-drawer";
import {
  resolveWorkspaceNavigationHref,
  WORKSPACE_NAVIGATION,
} from "@/config/workspace-navigation";
import { useAuth } from "@/features/authentication/auth-provider";
import { organizationApi, type OrganizationWorkspace } from "@/features/organizations/organization-api";

export function OrganizationWorkspaceShell({
  organizationId,
  children,
}: {
  organizationId: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { status } = useAuth();
  const [workspace, setWorkspace] = useState<OrganizationWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    organizationApi.workspace(organizationId)
      .then((value) => { if (active) setWorkspace(value); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to verify organisation workspace access.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [organizationId, status]);

  const route = WORKSPACE_NAVIGATION.organization.find(
    (entry) => resolveWorkspaceNavigationHref(entry, organizationId) === pathname,
  );
  const denied = Boolean(
    route?.readiness === "implemented" &&
    route.permissionKeys.some((permission) => !workspace?.permissions.includes(permission)),
  );

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <WorkspaceNavigationDrawer
              workspace="organization"
              label="Organisation workspace"
              organizationId={organizationId}
              permissions={workspace?.permissions ?? []}
            />
            <AssetPassBrand href="/organization/overview" />
            {workspace && <span className="hidden max-w-64 truncate border-l border-slate-200 pl-3 text-sm font-medium text-slate-600 md:inline">{workspace.organization.displayName}</span>}
          </div>
          <WorkspaceContextSwitcher />
        </div>
      </header>
      <div className="mx-auto flex max-w-[1600px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white px-4 py-6 lg:block">
          <WorkspaceNavigation
            workspace="organization"
            organizationId={organizationId}
            permissions={workspace?.permissions ?? []}
          />
        </aside>
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {loading ? (
            <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Verifying organisation workspace navigation and permissions…</p>
          ) : error ? (
            <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">{error}</div>
          ) : denied ? (
            <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <h1 className="font-semibold text-amber-950">Access not available</h1>
              <p className="mt-2 text-sm text-amber-900">Your current organisation permissions do not include access to this destination. Contact an authorised organisation administrator if you believe this is incorrect.</p>
            </div>
          ) : workspace ? children : null}
        </div>
      </div>
    </main>
  );
}
