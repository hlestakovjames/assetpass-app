"use client";

import { useEffect, useRef, useState } from "react";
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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const desktopHiddenClass = desktopBreakpoint === "xl" ? "xl:hidden" : "lg:hidden";

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const drawer = drawerRef.current;
    const focusableElements = () =>
      drawer?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? [];

    const firstFocusable = focusableElements()[0];
    (firstFocusable ?? drawer)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      const elements = focusableElements();
      const first = elements[0];
      const last = elements[elements.length - 1];

      if (!first || !last) {
        event.preventDefault();
        drawer?.focus();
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
        : triggerRef.current;
      restoreTarget?.focus();
      previousFocusRef.current = null;
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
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
            ref={drawerRef}
            id={`${workspace}-workspace-mobile-navigation`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${workspace}-workspace-mobile-navigation-title`}
            tabIndex={-1}
            className="absolute inset-y-0 left-0 w-[min(86vw,340px)] overflow-y-auto bg-white p-4 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
              <p
                id={`${workspace}-workspace-mobile-navigation-title`}
                className="text-sm font-semibold text-slate-900"
              >
                {label}
              </p>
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
