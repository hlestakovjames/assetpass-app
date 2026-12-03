"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/features/authentication/auth-provider";
import {
  selectWorkspaceContext,
  type AvailableWorkspace,
} from "@/features/authentication/auth-client";

export type WorkspaceNavLink = { href: string; label: string };

function sameWorkspace(left: AvailableWorkspace | null | undefined, right: AvailableWorkspace) {
  return Boolean(
    left &&
    left.type === right.type &&
    (left.type === "platform" || left.id === right.id),
  );
}

export function MobileWorkspaceNavigation({
  links,
  workspaceLabel,
}: {
  links: WorkspaceNavLink[];
  workspaceLabel: string;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function navigate(link: WorkspaceNavLink) {
    if (navigatingTo) return;
    setError("");
    setNavigatingTo(link.href);
    try {
      const targetWorkspace = user?.availableWorkspaces.find(
        (workspace) => workspace.href === link.href,
      );
      if (targetWorkspace && !sameWorkspace(user?.selectedWorkspace, targetWorkspace)) {
        await selectWorkspaceContext(targetWorkspace);
      }
      setOpen(false);
      router.push(link.href);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to switch workspace. Your current context has not been changed.",
      );
    } finally {
      setNavigatingTo(null);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Open ${workspaceLabel} navigation`}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-xl text-slate-700 hover:bg-slate-50 sm:hidden"
      >
        ☰
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] sm:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-slate-950/50"
          />
          <aside
            className="absolute inset-y-0 left-0 flex w-[min(84vw,320px)] flex-col bg-white shadow-2xl"
            aria-label={`${workspaceLabel} navigation`}
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <span className="font-semibold text-slate-900">{workspaceLabel}</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setOpen(false)}
                className="grid size-10 place-items-center rounded-lg text-2xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={(event) => { event.preventDefault(); void navigate(link); }}
                  aria-disabled={navigatingTo !== null}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800 aria-disabled:opacity-60"
                >
                  <span>{link.label}</span>
                  {navigatingTo === link.href && (
                    <span className="text-xs text-slate-500">Switching…</span>
                  )}
                </Link>
              ))}
              {error && (
                <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs leading-5 text-rose-700">
                  {error}
                </p>
              )}
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}
