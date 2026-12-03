"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DataPanel, ErrorNotice, PlatformAdminFrame } from "./platform-admin-frame";
import { platformApi, type PlatformOrganization, type PlatformUser } from "@/features/platform/platform-api";
import { useAuth } from "@/features/authentication/auth-provider";

export function PlatformOverview() {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState<PlatformOrganization[]>([]);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const platformPermissions = user?.platformPermissions ?? [];
  const canReadOrganizations = platformPermissions.includes("platform.organizations.read");
  const canReviewOrganizations =
    canReadOrganizations && platformPermissions.includes("platform.organizations.review");
  const canReadUsers = platformPermissions.includes("platform.users.read");
  const canReadRoles = platformPermissions.includes("platform.roles.read");

  useEffect(() => {
    let active = true;
    const tasks: Promise<void>[] = [];

    if (canReadOrganizations) {
      tasks.push(
        platformApi.organizations()
          .then((records) => { if (active) setOrganizations(records); })
          .catch((cause: unknown) => {
            if (active) setError(cause instanceof Error ? cause.message : "Unable to load the organization summary.");
          }),
      );
    }

    if (canReadUsers) {
      tasks.push(
        platformApi.users()
          .then((records) => { if (active) setUsers(records); })
          .catch((cause: unknown) => {
            if (active) setError(cause instanceof Error ? cause.message : "Unable to load the user summary.");
          }),
      );
    }

    if (tasks.length > 0) {
      Promise.all(tasks).finally(() => { if (active) setLoading(false); });
    }

    return () => { active = false; };
  }, [canReadOrganizations, canReadUsers]);

  const hasSummaryPermissions = canReadOrganizations || canReadUsers;
  const isLoading = hasSummaryPermissions && loading;

  const metrics = [
    ...(canReadOrganizations ? [
      { label: "Organizations", value: organizations.length, href: "/platform/organizations", detail: "Registered organization records" },
      { label: "Awaiting review", value: organizations.filter((item) => item.status === "pending_review").length, href: canReviewOrganizations ? "/platform/registrations" : "/platform/organizations", detail: "Applications requiring a decision or further review" },
      { label: "Active organizations", value: organizations.filter((item) => item.status === "active").length, href: "/platform/organizations", detail: "Approved organization workspaces" },
    ] : []),
    ...(canReadUsers ? [
      { label: "User accounts", value: users.length, href: "/platform/users", detail: "Accounts returned by the directory" },
    ] : []),
  ];

  return (
    <PlatformAdminFrame title="Platform overview" description="A permission-scoped summary of the platform information available to your current appointment. Directory records remain subject to their separate purpose-bound access controls.">
      {error && <div className="mb-5"><ErrorNotice message={error} /></div>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => <Link key={metric.label} href={metric.href} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300"><p className="text-sm font-medium text-slate-500">{metric.label}</p><p className="mt-3 text-4xl font-semibold tracking-tight">{isLoading ? "—" : metric.value}</p><p className="mt-2 text-xs text-slate-500">{metric.detail}</p></Link>)}
        {!metrics.length && !hasSummaryPermissions && <DataPanel><p className="text-sm text-slate-600">No directory summaries are assigned to this account. Your available platform modules are shown in the navigation.</p></DataPanel>}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {canReadOrganizations && <DataPanel>
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Recent organization registrations</h2><p className="mt-1 text-sm text-slate-500">Latest records submitted to the platform</p></div><Link href="/platform/organizations" className="text-sm font-semibold text-teal-700 hover:underline">View all</Link></div>
          {isLoading ? <p className="py-8 text-sm text-slate-500">Loading…</p> : organizations.length === 0 ? <p className="py-8 text-sm text-slate-500">No organization registrations available.</p> : <div className="mt-4 divide-y divide-slate-100">{organizations.slice(0, 5).map((organization) => <div key={organization.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{organization.displayName}</p><p className="mt-1 text-xs text-slate-500">{organization.category} · {new Date(organization.createdAt).toLocaleDateString()}</p></div><span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-600">{organization.status.replaceAll("_", " ")}</span></div>)}</div>}
        </DataPanel>}
        <DataPanel>
          <div><h2 className="text-lg font-semibold">Available administration modules</h2><p className="mt-1 text-sm text-slate-500">Only modules supported by your effective platform permission grants are linked here.</p></div>
          <div className="mt-4 grid gap-3">
            {canReadUsers && <Link href="/platform/users" className="rounded-xl border border-slate-200 p-4 hover:border-teal-300"><p className="font-semibold">User management</p><p className="mt-1 text-sm text-slate-500">Access the user directory when its separate sensitive-access requirements are satisfied.</p></Link>}
            {canReadRoles && <Link href="/platform/roles-permissions" className="rounded-xl border border-slate-200 p-4 hover:border-teal-300"><p className="font-semibold">Roles & permissions</p><p className="mt-1 text-sm text-slate-500">View and manage platform role assignments within your authority.</p></Link>}
            {canReviewOrganizations && <Link href="/platform/registrations" className="rounded-xl border border-slate-200 p-4 hover:border-teal-300"><p className="font-semibold">Registration reviews</p><p className="mt-1 text-sm text-slate-500">Review organization registration requests within your delegated authority.</p></Link>}
            {!canReadUsers && !canReadRoles && !canReviewOrganizations && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No additional administration modules are assigned to this account.</p>}
          </div>
        </DataPanel>
      </div>
    </PlatformAdminFrame>
  );
}
