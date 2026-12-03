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
    } catch {\n      // The auth client clears the local session even if the request fails.\n    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <WorkspaceNavigationDrawer workspace="individual" label="Individual workspace" />
            <AssetPassBrand href="/individual/overview" />
          </div>
          <div className="flex items-center gap-2">
            <WorkspaceContextSwitcher />
            <button type="button" onClick={() => void signOut()} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 sm:text-sm">Sign out</button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1600px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white px-4 py-6 lg:block">
          <WorkspaceNavigation workspace="individual" />
          <div className="mt-8 border-t border-slate-100 pt-4">
            <p className="truncate text-xs font-semibold text-slate-700">{user?.fullName ?? "AssetPass account"}</p>
            <p className="mt-1 truncate text-xs text-slate-500">{user?.email ?? ""}</p>
          </div>
        </aside>
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</div>
      </div>
    </main>
  );
}
