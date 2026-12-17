"use client";

import { useState } from "react";
import { WorkspaceNavigation } from "@/components/shared/workspace-navigation";
import type { AppWorkspace } from "@/config/workspace-navigation";

export function WorkspaceNavigationDrawer({
  workspace,
  permissions = [],
  organizationId,
  label,
  desktopBreakpoint = "lg",
}: {
  workspace: AppWorkspace;
  permissions?: readonly string[];
  organizationId?: string;
  label: string;
  desktopBreakpoint?: "lg" | "xl";
}) {
  const [open, setOpen] = useState(false);
  const desktopHiddenClass = desktopBreakpoint === "xl" ? "xl:hidden" : "lg:hidden";

  return (
    <>
      <button
        type="button"
        aria-label={`Open ${label} navigation`}
        aria-expanded={open}
        aria-controls={`${workspace}-workspace-mobile-navigation`}
        onClick={() => setOpen(true)}
        className={`grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-xl text-slate-700 hover:bg-slate-50 ${desktopHiddenClass}`}
      >
        <span aria-hidden="true">☰</span>
      </button>
      {open && (
        <div className={`fixed inset-0 z-[70] ${desktopHiddenClass}`}>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-slate-950/50"
          />
          <aside
            id={`${workspace}-workspace-mobile-navigation`}
            aria-label={label}
            className="absolute inset-y-0 left-0 w-[min(86vw,340px)] overflow-y-auto bg-white p-4 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
              <p className="text-sm font-semibold text-slate-900">{label}</p>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setOpen(false)}
                className="grid size-10 place-items-center rounded-lg text-2xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <WorkspaceNavigation
              workspace={workspace}
              permissions={permissions}
              organizationId={organizationId}
              onNavigate={() => setOpen(false)}
              compact
            />
          </aside>
        </div>
      )}
    </>
  );
}
