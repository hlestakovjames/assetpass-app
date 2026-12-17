"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AssetPassBrand } from "@/components/shared/assetpass-brand";
import { WorkspaceContextSwitcher } from "@/components/shared/workspace-context-switcher";
import { WorkspaceNavigation } from "@/components/shared/workspace-navigation";
import { WorkspaceNavigationDrawer } from "@/components/shared/workspace-navigation-drawer";
import { useAuth } from "@/features/authentication/auth-provider";

export function IndividualWorkspaceShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  async function signOut() {
    try {
      await logout();
    } catch {
      // The auth client clears the local session even if the request fails.
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:flex-nowrap sm:gap-3 sm:px-6 sm:py-0">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <WorkspaceNavigationDrawer
              workspace="individual"
              label="Individual workspace"
              desktopBreakpoint="xl"
            />
            <AssetPassBrand href="/individual/overview" className="gap-2" />
          </div>
          <div className="flex w-full min-w-0 items-center justify-end gap-1.5 sm:w-auto sm:gap-2">
            <WorkspaceContextSwitcher />
            <button
              type="button"
              onClick={() => void signOut()}
              className="min-h-10 shrink-0 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 sm:px-3 sm:text-sm"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Tablet uses a browsable navigation strip; phone uses the drawer and desktop the persistent sidebar. */}
      <div className="hidden border-b border-slate-200 bg-white md:block xl:hidden">
        <div className="mx-auto max-w-[1600px] px-4 py-2 sm:px-6">
          <div
            aria-label="Individual workspace navigation"
            className="max-h-24 overflow-x-auto overflow-y-hidden overscroll-x-contain md:[&_nav]:flex md:[&_nav]:w-max md:[&_nav]:min-w-full md:[&_nav]:gap-6 md:[&_nav]:space-y-0 md:[&_section]:min-w-max md:[&_section]:shrink-0 md:[&_h2]:px-2 md:[&_ul]:mt-1 md:[&_ul]:flex md:[&_ul]:flex-wrap md:[&_ul]:gap-1 md:[&_ul]:space-y-0 md:[&_a]:min-h-9 md:[&_a]:py-1"
          >
            <WorkspaceNavigation workspace="individual" compact />
          </div>
          <div className="mt-2 flex min-w-0 items-center justify-between gap-3 border-t border-slate-100 pt-2">
            <p className="min-w-0 truncate text-[11px] font-semibold text-slate-700">
              {user?.fullName ?? "AssetPass account"}
            </p>
            <p className="hidden max-w-[45%] truncate text-[11px] text-slate-500 sm:block">
              {user?.email ?? ""}
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1600px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white px-4 py-6 xl:block">
          <WorkspaceNavigation workspace="individual" />
          <div className="mt-8 border-t border-slate-100 pt-4">
            <p className="truncate text-xs font-semibold text-slate-700">
              {user?.fullName ?? "AssetPass account"}
            </p>
            <p className="mt-1 truncate text-xs text-slate-500">{user?.email ?? ""}</p>
          </div>
        </aside>
        <div className="min-w-0 flex-1 px-3 py-5 sm:px-6 sm:py-8 xl:px-8">
          {children}
        </div>
      </div>
    </main>
  );
}
