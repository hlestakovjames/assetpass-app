"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/features/authentication/auth-provider";
import { selectWorkspaceContext } from "@/features/authentication/auth-client";
import { organizationApi, type OrganizationContext } from "@/features/organizations/organization-api";
import { MobileWorkspaceNavigation } from "@/components/shared/mobile-workspace-navigation";
import { AssetPassBrand } from "@/components/shared/assetpass-brand";
import { WorkspaceContextSwitcher } from "@/components/shared/workspace-context-switcher";

export function OrganizationWorkspaceHome() {
  const router = useRouter();
  const { status, user, refreshIdentity } = useAuth();
  const [organizations, setOrganizations] = useState<OrganizationContext[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [acceptingMembershipId, setAcceptingMembershipId] = useState<string | null>(null);
  const [openingWorkspaceId, setOpeningWorkspaceId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (status !== "authenticated") return;

    let active = true;
    organizationApi.mine()
      .then((items) => { if (active) setOrganizations(items); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load organization memberships.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status]);

  const active = organizations.filter((item) => item.status === "active" && item.membership_status === "active");
  const pending = organizations.filter((item) => item.status === "pending_review" || item.membership_status === "pending");

  async function openOrganizationWorkspace(item: OrganizationContext) {
    if (openingWorkspaceId !== null) return;
    const workspace = user?.availableWorkspaces.find(
      (candidate) => candidate.type === "organization" && candidate.id === item.id,
    );
    if (!workspace) {
      setError("This organization does not currently have an active workspace available to your account.");
      return;
    }

    setOpeningWorkspaceId(item.id);
    setError("");
    try {
      if (
        user?.selectedWorkspace?.type !== "organization" ||
        user.selectedWorkspace.id !== item.id
      ) {
        await selectWorkspaceContext(workspace);
      }
      router.push(workspace.href);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Unable to select this organization workspace.",
      );
    } finally {
      setOpeningWorkspaceId(null);
    }
  }

  async function acceptInvitation(item: OrganizationContext) {
    setAcceptingMembershipId(item.membership_id);
    setError("");
    setNotice("");
    try {
      await organizationApi.acceptInvitation(item.id, item.membership_id);
      await refreshIdentity();
      const refreshed = await organizationApi.mine();
      setOrganizations(refreshed);
      setNotice(`You have joined ${item.display_name}. Its workspace is now available.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to accept this organization invitation.");
    } finally {
      setAcceptingMembershipId(null);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-5"><div className="flex items-center gap-3"><MobileWorkspaceNavigation workspaceLabel="Organization workspace" links={[{ href: "/organization/overview", label: "Your organizations" }, { href: "/individual/overview", label: "Individual workspace" }]} /><AssetPassBrand href="/organization/overview" /></div><WorkspaceContextSwitcher /></div></header>
      <div className="mx-auto max-w-6xl px-5 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Organization workspace</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Your organizations</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Choose an organization to manage its members and, as the asset modules become available, its assets and lifecycle operations. Your personal account remains separate from each organization membership.</p>
        {error && <div role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
        {notice && <div role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}
        {status !== "loading" && status !== "authenticated" ? <div role="alert" className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Sign in to view your organization memberships.</div> : loading ? <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading your organization memberships…</div> : (
          <>
            <section className="mt-8"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Active workspaces</h2><span className="text-sm text-slate-500">{active.length} available</span></div>
              {active.length ? <div className="mt-4 grid gap-4 md:grid-cols-2">{active.map((item) => <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{item.display_name}</h3><p className="mt-1 text-sm text-slate-500">{item.category}</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Active</span></div><div className="mt-5 flex flex-wrap gap-2"><Link href={`/organization/${item.id}`} onClick={(event) => { event.preventDefault(); void openOrganizationWorkspace(item); }} aria-disabled={openingWorkspaceId !== null} className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 aria-disabled:opacity-60">{openingWorkspaceId === item.id ? "Opening…" : "Open workspace"}</Link></div></article>)}</div> : <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500">You do not currently have an active organization workspace.</div>}
            </section>
            <section className="mt-10"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Pending registrations or invitations</h2><span className="text-sm text-slate-500">{pending.length} pending</span></div>
              {pending.length ? <div className="mt-4 space-y-3">{pending.map((item) => {
                const invitationReady = item.membership_status === "pending" && item.status === "active";
                const awaitingReview = item.membership_status === "pending" && item.status === "pending_review";
                return <div key={item.membership_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"><div><p className="font-medium">{item.display_name}</p><p className="mt-1 text-xs text-slate-500">{item.category}</p></div><div className="flex flex-wrap items-center gap-3"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold capitalize text-amber-800">{awaitingReview ? "Awaiting platform review" : invitationReady ? "Invitation pending" : item.status.replaceAll("_", " ")}</span>{invitationReady && <button type="button" onClick={() => void acceptInvitation(item)} disabled={acceptingMembershipId !== null} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60">{acceptingMembershipId === item.membership_id ? "Accepting…" : "Accept invitation"}</button>}</div></div>;
              })}</div> : <p className="mt-4 text-sm text-slate-500">There are no pending organization records.</p>}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
