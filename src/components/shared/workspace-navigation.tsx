"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  groupNavigationItems,
  visibleNavigationItems,
  type AppWorkspace,
} from "@/config/workspace-navigation";

export function WorkspaceNavigation({
  workspace,
  permissions = [],
  organizationId,
  onNavigate,
  compact = false,
}: {
  workspace: AppWorkspace;
  permissions?: readonly string[];
  organizationId?: string;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const pathname = usePathname();
  const groups = groupNavigationItems(
    visibleNavigationItems(workspace, permissions, organizationId),
  );

  return (
    <nav aria-label={`${workspace} workspace navigation`} className={compact ? "space-y-5" : "space-y-6"}>
      {groups.map((group) => (
        <section key={group.title}>
          <h2 className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            {group.title}
          </h2>
          <ul className="mt-2 space-y-1">
            {group.items.map((entry) => {
              const active = entry.readiness === "implemented" &&
                (pathname === entry.href || pathname.startsWith(entry.href + "/"));
              return (
                <li key={entry.key}>
                  {entry.readiness === "implemented" ? (
                    <Link
                      href={entry.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-10 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${active ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}
                    >
                      <span>{entry.label}</span>
                    </Link>
                  ) : (
                    <div
                      aria-disabled="true"
                      title={entry.summary}
                      className="flex min-h-10 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-slate-400"
                    >
                      <span>{entry.label}</span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                        Planned
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}
