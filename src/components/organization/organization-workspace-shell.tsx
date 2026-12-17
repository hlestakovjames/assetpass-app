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
  const { status, user } = useAuth();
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
    <main className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:flex-nowrap sm:gap-3 sm:px-6 sm:py-0">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <WorkspaceNavigationDrawer
              workspace="organization"
              label="Organisation workspace"
              organizationId={organizationId}
              permissions={workspace?.permissions ?? []}
              desktopBreakpoint="xl"
            />
            <AssetPassBrand href="/organization/overview" className="gap-2" />
            {workspace && (
              <span className="hidden max-w-64 truncate border-l border-slate-200 pl-3 text-sm font-medium text-slate-600 md:inline">
                {workspace.organization.displayName}
              </span>
            )}
          </div>
          <div className="flex w-full min-w-0 items-center justify-end gap-1.5 sm:w-auto sm:gap-2">
            <WorkspaceContextSwitcher />
          </div>
        </div>
      </header>

      {/* Tablet navigation remains separate from the phone drawer and desktop sidebar. */}
      <div className="hidden border-b border-slate-200 bg-white md:block xl:hidden">
        <div className="mx-auto max-w-[1600px] px-4 py-2 sm:px-6">
          <div
            aria-label="Organisation workspace navigation"
            className="max-h-24 overflow-x-auto overflow-y-hidden overscroll-x-contain md:[&_nav]:flex md:[&_nav]:w-max md:[&_nav]:min-w-full md:[&_nav]:gap-6 md:[&_nav]:space-y-0 md:[&_section]:min-w-max md:[&_section]:shrink-0 md:[&_h2]:px-2 md:[&_ul]:mt-1 md:[&_ul]:flex md:[&_ul]:flex-wrap md:[&_ul]:gap-1 md:[&_ul]:space-y-0 md:[&_a]:min-h-9 md:[&_a]:py-1"
          >
            <WorkspaceNavigation
              workspace="organization"
              organizationId={organizationId}
              permissions={workspace?.permissions ?? []}
              compact
            />
          </div>
          <div className="mt-2 flex min-w-0 items-center justify-between gap-3 border-t border-slate-100 pt-2">
            <p className="min-w-0 truncate text-[11px] font-semibold text-slate-700">
              {workspace?.organization.displayName ?? "Organisation workspace"}
            </p>
            <p className="hidden max-w-[45%] truncate text-[11px] text-slate-500 sm:block">
              {user?.fullName ?? ""}
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1600px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white px-4 py-6 xl:block">
          <WorkspaceNavigation
            workspace="organization"
            organizationId={organizationId}
            permissions={workspace?.permissions ?? []}
          />
        </aside>
        <div className="min-w-0 flex-1 px-3 py-5 sm:px-6 sm:py-8 xl:px-8">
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
