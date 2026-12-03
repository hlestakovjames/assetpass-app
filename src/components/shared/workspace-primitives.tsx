"use client";

import { useState, type ReactNode } from "react";

export function WorkspacePageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">{eyebrow}</p>}
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function WorkspacePanel({
  title,
  description,
  actions,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}>
      {(title || description || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>{title && <h2 className="text-base font-semibold text-slate-950">{title}</h2>}{description && <p className="mt-1 text-sm leading-5 text-slate-500">{description}</p>}</div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function WorkspaceFilterBar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">{children}</div>;
}

export function WorkspaceFormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <legend className="px-1 text-base font-semibold text-slate-950">{title}</legend>
      {description && <p className="mb-5 text-sm leading-6 text-slate-500">{description}</p>}
      <div className="space-y-4">{children}</div>
    </fieldset>
  );
}

export function WorkspaceStatusIndicator({ status, label }: { status: string; label?: string }) {
  const tone = ["active", "approved", "verified", "completed"].includes(status) ? "bg-emerald-50 text-emerald-700" :
    ["pending", "pending_review", "scheduled", "in_progress"].includes(status) ? "bg-amber-50 text-amber-800" :
    ["rejected", "suspended", "revoked", "failed"].includes(status) ? "bg-rose-50 text-rose-700" :
    "bg-slate-100 text-slate-600";
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>{label ?? status.replaceAll("_", " ")}</span>;
}

export type WorkspaceTableColumn<Row> = {
  key: keyof Row;
  label: string;
  render?: (row: Row) => ReactNode;
  align?: "left" | "right" | "center";
};

export function WorkspaceDataTable<Row extends Record<string, unknown>>({
  columns,
  rows,
  rowKey,
  emptyTitle = "No records yet",
  emptyDescription = "Records will appear here when this capability is connected.",
}: {
  columns: readonly WorkspaceTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: keyof Row;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (rows.length === 0) {
    return <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center"><h3 className="text-sm font-semibold text-slate-800">{emptyTitle}</h3><p className="mt-1 text-sm text-slate-500">{emptyDescription}</p></div>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50"><tr>{columns.map((column) => <th key={String(column.key)} scope="col" className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${column.align === "right" ? "text-right" : column.align === "center" ? "text-center" : "text-left"}`}>{column.label}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => <tr key={String(row[rowKey])} className="hover:bg-slate-50">{columns.map((column) => <td key={String(column.key)} className={`px-4 py-3 align-middle text-slate-700 ${column.align === "right" ? "text-right" : column.align === "center" ? "text-center" : "text-left"}`}>{column.render ? column.render(row) : String(row[column.key] ?? "—")}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function WorkspaceTabs({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: readonly { key: string; label: string; disabled?: boolean }[];
  activeTab: string;
  onChange: (key: string) => void;
}) {
  return (
    <div role="tablist" aria-label="Workspace sections" className="flex gap-1 overflow-x-auto border-b border-slate-200">
      {tabs.map((tab) => <button key={tab.key} type="button" role="tab" aria-selected={activeTab === tab.key} disabled={tab.disabled} onClick={() => onChange(tab.key)} className={`min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${activeTab === tab.key ? "border-teal-600 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-900"}`}>{tab.label}</button>)}
    </div>
  );
}

export function WorkspaceActionMenu({
  label = "Actions",
  items,
}: {
  label?: string;
  items: readonly { key: string; label: string; onSelect: () => void; disabled?: boolean; destructive?: boolean }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-block text-left">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="min-h-9 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{label} <span aria-hidden="true">⌄</span></button>
      {open && <div role="menu" className="absolute right-0 z-30 mt-2 min-w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-xl">{items.map((entry) => <button key={entry.key} type="button" role="menuitem" disabled={entry.disabled} onClick={() => { setOpen(false); entry.onSelect(); }} className={`block min-h-10 w-full rounded-lg px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40 ${entry.destructive ? "text-rose-700 hover:bg-rose-50" : "text-slate-700 hover:bg-slate-50"}`}>{entry.label}</button>)}</div>}
    </div>
  );
}
