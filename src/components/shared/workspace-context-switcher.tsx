"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import {
  selectWorkspaceContext,
  type AvailableWorkspace,
} from "@/features/authentication/auth-client";
import { useAuth } from "@/features/authentication/auth-provider";

function workspaceKey(workspace: AvailableWorkspace) {
  return `${workspace.type}:${workspace.id ?? "default"}`;
}

export function WorkspaceContextSwitcher() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [switchingKey, setSwitchingKey] = useState<string | null>(null);
  const [error, setError] = useState("");

  const workspaces = user?.availableWorkspaces ?? [];
  const activeWorkspace = useMemo(() => {
    if (user?.selectedWorkspace) return user.selectedWorkspace;
    return workspaces.find(
      (workspace) =>
        pathname === workspace.href ||
        pathname.startsWith(`${workspace.href.replace(/\/$/, "")}/`),
    ) ?? null;
  }, [pathname, user?.selectedWorkspace, workspaces]);

  useEffect(() => {
    setOpen(false);
    setError("");
  }, [pathname]);

  async function handleSelect(workspace: AvailableWorkspace) {
    if (switchingKey) return;
    const key = workspaceKey(workspace);
    if (activeWorkspace && workspaceKey(activeWorkspace) === key) {
      setOpen(false);
      return;
    }

    setSwitchingKey(key);
    setError("");
    try {
      // The backend validates the user's current entitlement, membership or
      // platform appointment and persists this context for the session.
      await selectWorkspaceContext(workspace);
      setOpen(false);
      router.push(workspace.href);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to switch workspace. Your current context has not been changed.",
      );
    } finally {
      setSwitchingKey(null);
    }
  }

  if (workspaces.length === 0) {
    return (
      <span className="inline-flex min-h-9 items-center rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-600">
        Account context
      </span>
    );
  }

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setError("");
          setOpen((value) => !value);
        }}
        disabled={switchingKey !== null}
        className="inline-flex min-h-10 max-w-[min(56vw,280px)] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 shadow-sm hover:border-teal-300 hover:bg-teal-50 disabled:opacity-60"
      >
        <span className="min-w-0">
          <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Current workspace
          </span>
          <span className="block truncate">
            {switchingKey
              ? "Switching workspace…"
              : activeWorkspace?.label ?? "Choose workspace"}
          </span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-slate-400">⌄</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Available workspaces"
          className="absolute right-0 z-[80] mt-2 max-h-[min(70vh,420px)] w-[min(88vw,340px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
        >
          <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            Available to this account
          </p>
          {workspaces.map((workspace) => {
            const key = workspaceKey(workspace);
            const selected = Boolean(
              activeWorkspace && workspaceKey(activeWorkspace) === key,
            );
            return (
              <button
                key={key}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={switchingKey !== null}
                onClick={() => void handleSelect(workspace)}
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-teal-50 disabled:opacity-60 ${selected ? "bg-teal-50 text-teal-900" : "text-slate-700"}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">
                    {workspace.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] capitalize text-slate-500">
                    {workspace.type} workspace
                  </span>
                </span>
                {selected && (
                  <span className="shrink-0 text-xs font-bold text-teal-700">
                    Current
                  </span>
                )}
                {switchingKey === key && (
                  <span className="shrink-0 text-xs text-slate-500">
                    Switching…
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="absolute right-0 z-[81] mt-2 w-[min(88vw,340px)] rounded-xl border border-rose-200 bg-white p-3 text-xs leading-5 text-rose-700 shadow-lg"
        >
          {error}
        </p>
      )}
    </div>
  );
}
