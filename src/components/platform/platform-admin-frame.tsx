"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/authentication/auth-provider";
import { AssetPassBrand } from "@/components/shared/assetpass-brand";
import { WorkspaceContextSwitcher } from "@/components/shared/workspace-context-switcher";
import { WorkspaceNavigation } from "@/components/shared/workspace-navigation";

export function PlatformAdminFrame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const platformPermissions = user?.platformPermissions ?? [];
  const router = useRouter();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileNavigationRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const navigation = mobileNavigationRef.current;
    const focusableElements = () =>
      navigation?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? [];
    (focusableElements()[0] ?? navigation)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileMenuOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusableElements();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) {
        event.preventDefault();
        navigation?.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      const restoreTarget = previousFocusRef.current?.isConnected
        ? previousFocusRef.current
        : menuTriggerRef.current;
      restoreTarget?.focus();
      previousFocusRef.current = null;
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white xl:flex">
        <AssetPassBrand href="/platform/overview" className="h-20 border-b border-slate-100 px-6" />
        <div className="border-b border-slate-100 px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace</p>
          <p className="mt-1 text-sm font-semibold text-slate-800">Platform Administration</p>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <WorkspaceNavigation workspace="platform" permissions={platformPermissions} />
        </div>
        <div className="border-t border-slate-100 p-4">
          <p className="truncate text-xs font-semibold text-slate-700">{user?.fullName ?? "Authenticated user"}</p>
          <p className="mt-1 truncate text-xs text-slate-500">{user?.email ?? "AssetPass account"}</p>
          <button type="button" onClick={() => setConfirmLogout(true)} disabled={signingOut}
            className="mt-3 min-h-10 w-full rounded-lg border border-rose-200 px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">
            ↪ <span className="ml-2">Sign out</span>
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <button type="button" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} className="absolute inset-0 bg-slate-950/50" />
          <aside
            ref={mobileNavigationRef}
            id="platform-mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-labelledby="platform-mobile-navigation-title"
            tabIndex={-1}
            className="absolute inset-y-0 left-0 flex w-[min(84vw,320px)] flex-col bg-white shadow-2xl"
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <AssetPassBrand href="/platform/overview" className="min-w-0" />
              <button type="button" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} className="grid size-10 place-items-center rounded-lg text-2xl text-slate-500 hover:bg-slate-100">×</button>
            </div>
            <div className="border-b border-slate-100 px-5 py-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace</p>
              <p id="platform-mobile-navigation-title" className="mt-1 text-sm font-semibold">Platform Administration</p>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-5">
              <WorkspaceNavigation workspace="platform" permissions={platformPermissions} onNavigate={() => setMobileMenuOpen(false)} compact />
            </div>
            <div className="border-t border-slate-100 p-4">
              <p className="truncate text-xs font-semibold text-slate-700">{user?.fullName ?? "Authenticated user"}</p>
              <p className="mt-1 truncate text-xs text-slate-500">{user?.email ?? "AssetPass account"}</p>
              <button type="button" onClick={() => { setMobileMenuOpen(false); setConfirmLogout(true); }} disabled={signingOut}
                className="mt-3 min-h-11 w-full rounded-lg border border-rose-200 px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">↪ <span className="ml-2">Sign out</span></button>
            </div>
          </aside>
        </div>
      )}

      <div className="xl:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 px-3 py-2 sm:flex-nowrap sm:gap-3 sm:px-6 xl:px-8">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                ref={menuTriggerRef}
                type="button"
                aria-label="Open Platform Administration navigation"
                aria-expanded={mobileMenuOpen}
                aria-controls="platform-mobile-navigation"
                onClick={() => setMobileMenuOpen(true)}
                className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-xl text-slate-700 hover:bg-slate-50 xl:hidden"
              >☰</button>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">Platform workspace</p>
                <p className="truncate text-sm font-semibold text-slate-800">{title}</p>
              </div>
            </div>
            <div className="flex w-full min-w-0 items-center justify-end gap-1.5 sm:w-auto sm:gap-2">
              <WorkspaceContextSwitcher />
              <div className="hidden min-w-0 text-right xl:block">
                <p className="max-w-[220px] truncate text-xs font-semibold text-slate-700">{user?.fullName ?? "Authenticated user"}</p>
                <p className="max-w-[220px] truncate text-xs text-slate-500">{user?.email ?? "AssetPass account"}</p>
              </div>
              <button type="button" onClick={() => setConfirmLogout(true)} disabled={signingOut}
                className="hidden min-h-10 shrink-0 items-center rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 xl:inline-flex">↪ <span className="ml-2">Sign out</span></button>
            </div>
          </div>
        </header>

        {/* Tablet navigation uses the shared permission-filtered catalogue; desktop retains its sidebar. */}
        <div className="hidden border-b border-slate-200 bg-white md:block xl:hidden">
          <div className="px-4 py-2 sm:px-6">
            <div
              aria-label="Platform Administration navigation"
              className="max-h-24 overflow-x-auto overflow-y-hidden overscroll-x-contain md:[&_nav]:flex md:[&_nav]:w-max md:[&_nav]:min-w-full md:[&_nav]:gap-6 md:[&_nav]:space-y-0 md:[&_section]:min-w-max md:[&_section]:shrink-0 md:[&_h2]:px-2 md:[&_ul]:mt-1 md:[&_ul]:flex md:[&_ul]:flex-wrap md:[&_ul]:gap-1 md:[&_ul]:space-y-0 md:[&_a]:min-h-9 md:[&_a]:py-1"
            >
              <WorkspaceNavigation workspace="platform" permissions={platformPermissions} compact />
            </div>
            <div className="mt-2 border-t border-slate-100 pt-2">
              <p className="truncate text-[11px] font-semibold text-slate-700">{user?.fullName ?? "Authenticated user"}</p>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8 xl:px-8">
          <div className="mb-7">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>
          </div>
          {children}
        </div>
      </div>

      {confirmLogout && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="platform-logout-title" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="platform-logout-title" className="text-lg font-semibold text-slate-950">Sign out of AssetPass?</h2>
            <p className="mt-2 text-sm text-slate-600">Your current session will be ended on this device.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" disabled={signingOut} onClick={() => setConfirmLogout(false)} className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" disabled={signingOut} onClick={handleLogout} className="min-h-10 rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50">{signingOut ? "Signing out…" : "Sign out"}</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export function DataPanel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}>{children}</section>;
}

export function ErrorNotice({ message }: { message: string }) {
  return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{message}</div>;
}

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700",
    approved: "bg-emerald-50 text-emerald-700",
    verified: "bg-emerald-50 text-emerald-700",
    pending_review: "bg-amber-50 text-amber-800",
    unverified: "bg-amber-50 text-amber-800",
    suspended: "bg-rose-50 text-rose-700",
    rejected: "bg-slate-100 text-slate-600",
    inactive: "bg-slate-100 text-slate-600",
  };
  const label = status.replaceAll("_", " ");
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${styles[status] ?? "bg-slate-100 text-slate-600"}`}>{label}</span>;
}
