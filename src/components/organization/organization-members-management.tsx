"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { organizationApi, type OrganizationMember, type OrganizationPermission, type OrganizationRoleDefinition, type OrganizationWorkspace, type OrganizationMembershipHistory } from "@/features/organizations/organization-api";
import { useAuth } from "@/features/authentication/auth-provider";

export function OrganizationMembersManagement({ organizationId }: { organizationId: string }) {
  const { user, status } = useAuth();
  const [workspace, setWorkspace] = useState<OrganizationWorkspace | null>(null);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [roleCatalog, setRoleCatalog] = useState<OrganizationRoleDefinition[]>([]);
  const [permissionCatalog, setPermissionCatalog] = useState<OrganizationPermission[]>([]);
  const [membershipHistories, setMembershipHistories] = useState<Record<string, OrganizationMembershipHistory>>({});
  const [historyLoadingId, setHistoryLoadingId] = useState<string | null>(null);
  const [customRoleKey, setCustomRoleKey] = useState("");
  const [customRoleName, setCustomRoleName] = useState("");
  const [customRoleDescription, setCustomRoleDescription] = useState("");
  const [customRoleReason, setCustomRoleReason] = useState("");
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [editingPermissionKeys, setEditingPermissionKeys] = useState<string[]>([]);
  const [permissionChangeReason, setPermissionChangeReason] = useState("");
  const [inviteReason, setInviteReason] = useState("");
  const [email, setEmail] = useState("");
  const [roleKey, setRoleKey] = useState("asset_manager");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reload = useCallback(async () => {
    const [nextWorkspace, nextMembers] = await Promise.all([
      organizationApi.workspace(organizationId),
      organizationApi.members(organizationId),
    ]);
    const nextRoles = nextWorkspace.permissions.includes("organization.roles.read")
      ? await organizationApi.roles(organizationId)
      : [];
    const nextPermissions = nextWorkspace.permissions.includes("organization.roles.permissions.manage")
      ? await organizationApi.permissions(organizationId)
      : [];
    setWorkspace(nextWorkspace);
    setMembers(nextMembers);
    setRoleCatalog(nextRoles);
    setPermissionCatalog(nextPermissions);
  }, [organizationId]);

  useEffect(() => {
    if (status !== "authenticated") return;

    let active = true;
    Promise.all([organizationApi.workspace(organizationId), organizationApi.members(organizationId)])
      .then(async ([nextWorkspace, nextMembers]) => {
        const nextRoles = nextWorkspace.permissions.includes("organization.roles.read")
          ? await organizationApi.roles(organizationId)
          : [];
        const nextPermissions = nextWorkspace.permissions.includes("organization.roles.permissions.manage")
          ? await organizationApi.permissions(organizationId)
          : [];
        if (active) {
          setWorkspace(nextWorkspace);
          setMembers(nextMembers);
          setRoleCatalog(nextRoles);
          setPermissionCatalog(nextPermissions);
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load organization members.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [organizationId, status]);

  async function viewMembershipHistory(member: OrganizationMember) {
    if (membershipHistories[member.id]) {
      setMembershipHistories((current) => {
        const next = { ...current };
        delete next[member.id];
        return next;
      });
      return;
    }
    setHistoryLoadingId(member.id);
    setError("");
    try {
      const history = await organizationApi.membershipHistory(organizationId, member.id);
      setMembershipHistories((current) => ({ ...current, [member.id]: history }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load membership history.");
    } finally {
      setHistoryLoadingId(null);
    }
  }

  async function invite() {
    if (!email.trim()) { setError("Enter the email address of an existing AssetPass user."); return; }
    if (inviteReason.trim().length < 5) { setError("Provide a reason for the invitation."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const invitation = await organizationApi.invite(organizationId, email.trim(), roleKey, inviteReason.trim());
      setEmail("");
      setInviteReason("");
      await reload();
      setNotice(`Invitation created for ${invitation.fullName} (${invitation.email}). They must sign in and accept it before organization access becomes active.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create the invitation.");
    } finally { setSaving(false); }
  }

  async function changeRole(member: OrganizationMember, nextRole: string) {
    const reason = window.prompt("Reason for changing this member's operational role:")?.trim();
    if (!reason || reason.length < 5) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await organizationApi.changeMemberRole(organizationId, member.id, nextRole, reason);
      await reload();
      setNotice("Organization role updated and audited.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update this member's role.");
    } finally { setSaving(false); }
  }

  async function changeStatus(member: OrganizationMember, status: "active" | "suspended" | "removed") {
    const label = status === "active" ? "reactivate" : status === "suspended" ? "suspend" : "remove";
    if (!window.confirm(`Are you sure you want to ${label} ${member.user?.fullName ?? "this member"}?`)) return;
    const reason = window.prompt("Reason for this membership status change:")?.trim();
    if (!reason || reason.length < 5) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await organizationApi.changeMemberStatus(organizationId, member.id, status, reason);
      await reload();
      setNotice(status === "active" ? "Membership reactivated." : status === "suspended" ? "Membership suspended." : "Membership removed.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update membership status.");
    } finally { setSaving(false); }
  }

  async function createCustomRole() {
    if (customRoleKey.trim().length < 2 || customRoleName.trim().length < 2 || customRoleReason.trim().length < 5) {
      setError("Enter a valid custom role key and display name.");
      return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      await organizationApi.createRole(organizationId, {
        key: customRoleKey.trim().toLowerCase(),
        name: customRoleName.trim(),
        description: customRoleDescription.trim() || undefined,
        reason: customRoleReason.trim(),
      });
      setCustomRoleKey(""); setCustomRoleName(""); setCustomRoleDescription(""); setCustomRoleReason("");
      await reload();
      setNotice("Custom organization role created. Configure its permissions before assigning it.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create custom role."); }
    finally { setSaving(false); }
  }

  function beginEditRole(role: OrganizationRoleDefinition) {
    setEditingRoleId(role.id);
    setEditingPermissionKeys(role.permissions.map((permission) => permission.key));
    setPermissionChangeReason("");
  }

  async function saveCustomRolePermissions() {
    if (!editingRoleId || permissionChangeReason.trim().length < 5) {
      setError("Provide a reason for changing this custom role's permissions.");
      return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      await organizationApi.replaceRolePermissions(organizationId, editingRoleId, editingPermissionKeys, permissionChangeReason.trim());
      await reload();
      setEditingRoleId(null); setEditingPermissionKeys([]); setPermissionChangeReason("");
      setNotice("Custom role permissions updated and audited.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update custom role permissions."); }
    finally { setSaving(false); }
  }

  async function deactivateCustomRole(role: OrganizationRoleDefinition) {
    const reason = window.prompt("Reason for deactivating the custom role " + role.name + ":")?.trim();
    if (!reason || reason.length < 5) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await organizationApi.deactivateRole(organizationId, role.id, reason);
      await reload();
      if (editingRoleId === role.id) setEditingRoleId(null);
      setNotice("Custom role deactivated.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to deactivate custom role."); }
    finally { setSaving(false); }
  }

  const assignableRoles = roleCatalog.filter((role) => role.isAssignable !== false);

  const canManage = Boolean(workspace?.permissions.includes("organization.members.manage"));
  const canAssignRoles = Boolean(workspace?.permissions.includes("organization.roles.manage"));
  const canManageRoles = Boolean(workspace?.permissions.includes("organization.roles.permissions.manage"));

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><Link href="/organization/overview" className="text-lg font-bold">Asset<span className="text-teal-600">Pass</span></Link><Link href={`/organization/${organizationId}`} className="text-sm font-medium text-slate-600 hover:text-slate-950">Back to workspace</Link></div></header>
      <div className="mx-auto max-w-6xl px-5 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Organization administration</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Members & access</h1>
        <p className="mt-2 text-sm text-slate-600">{workspace?.organization.displayName ?? "Organization workspace"} · Manage membership and organization-scoped roles.</p>
        {error && <div role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
        {notice && <div role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}
        {status !== "loading" && status !== "authenticated" ? <div role="alert" className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Sign in to view organization members and access rules.</div> : loading ? <p className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading members and access rules…</p> : workspace && (
          <>
            {!canManage && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">You can view this workspace, but your role does not permit member administration.</div>}
            <div className="mt-8 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
              <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold">Invite a member</h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">Invitations are currently limited to people who already have an active AssetPass account. The invited person must accept before membership becomes active.</p>
                <label className="mt-5 block"><span className="text-xs font-semibold text-slate-600">Account email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="person@example.com" disabled={!canManage || saving} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 disabled:bg-slate-100" /></label>
                <label className="mt-4 block"><span className="text-xs font-semibold text-slate-600">Reason for invitation</span><textarea value={inviteReason} onChange={(event) => setInviteReason(event.target.value)} rows={2} maxLength={1000} disabled={!canManage || saving} placeholder="Why is this person being invited?" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm disabled:bg-slate-100" /></label>
                <label className="mt-4 block"><span className="text-xs font-semibold text-slate-600">Organization role</span><select value={roleKey} onChange={(event) => setRoleKey(event.target.value)} disabled={!canManage || saving} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm disabled:bg-slate-100">{assignableRoles.map((role) => <option key={role.key} value={role.key}>{role.name}</option>)}</select></label>
                <button onClick={() => void invite()} disabled={!canManage || saving || !email.trim() || inviteReason.trim().length < 5} className="mt-5 w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Please wait…" : "Create invitation"}</button>
                <p className="mt-3 text-xs leading-5 text-slate-400">Email delivery is not connected yet. The invitation is recorded in AssetPass and appears as pending for the invited user.</p>
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Organization members</h2><p className="mt-1 text-sm text-slate-500">Membership status and assigned organization role.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{members.length} records</span></div>
                <div className="mt-5 space-y-3">
                  {members.map((member) => <article key={member.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold">{member.user?.fullName ?? "Unknown account"}</p><p className="mt-1 break-all text-xs text-slate-500">{member.user?.email ?? "Account unavailable"}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${member.status === "active" ? "bg-emerald-50 text-emerald-700" : member.status === "pending" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{member.status}</span></div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-1.5">
                        {member.governancePosition === "founding_owner" && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800">Founding Owner · Governance</span>}
                        {member.roles.map((role) => <span key={role.key} className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800">{role.name}</span>)}
                        {member.roles.length === 0 && <span className="text-xs text-slate-500">No operational role assigned</span>}
                      </div>
                      {canAssignRoles && member.status === "active" && member.user?.id !== user?.id && <select aria-label={`Role for ${member.user?.fullName ?? "member"}`} disabled={saving} value={member.roles[0]?.key ?? ""} onChange={(event) => void changeRole(member, event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"><option value="">Assign operational role</option>{member.roles.filter((assignedRole) => !assignableRoles.some((option) => option.key === assignedRole.key)).map((assignedRole) => <option key={assignedRole.key} value={assignedRole.key} disabled>Legacy: {assignedRole.name} (not assignable)</option>)}{assignableRoles.map((role) => <option key={role.key} value={role.key}>{role.name}</option>)}</select>}
                    </div>
                    {workspace.permissions.includes("organization.members.read") && <div className="mt-3 border-t border-slate-100 pt-3">
                      <button type="button" disabled={historyLoadingId === member.id} onClick={() => void viewMembershipHistory(member)} className="text-xs font-semibold text-teal-800 hover:text-teal-950 disabled:opacity-50">
                        {historyLoadingId === member.id ? "Loading history…" : membershipHistories[member.id] ? "Hide membership history" : "View membership history"}
                      </button>
                      {membershipHistories[member.id] && <div className="mt-3 grid gap-4 rounded-lg bg-slate-50 p-3 md:grid-cols-2">
                        <div>
                          <h3 className="text-xs font-semibold text-slate-800">Membership events</h3>
                          <ol className="mt-2 space-y-2">
                            {membershipHistories[member.id].events.map((event) => <li key={event.id} className="border-l-2 border-teal-300 pl-3">
                              <p className="text-xs font-semibold text-slate-800">{event.eventType.replaceAll("_", " ")}</p>
                              <p className="mt-0.5 text-[11px] text-slate-500">{event.previousStatus ?? "—"} → {event.newStatus ?? "—"} · {new Date(event.effectiveAt).toLocaleString()}</p>
                              {event.reason && <p className="mt-1 text-[11px] leading-4 text-slate-600">{event.reason}</p>}
                            </li>)}
                            {membershipHistories[member.id].events.length === 0 && <li className="text-xs text-slate-500">No lifecycle events recorded.</li>}
                          </ol>
                        </div>
                        <div>
                          <h3 className="text-xs font-semibold text-slate-800">Operational role history</h3>
                          <ol className="mt-2 space-y-2">
                            {membershipHistories[member.id].roleAssignments.map((assignment) => <li key={assignment.id} className="border-l-2 border-violet-300 pl-3">
                              <p className="text-xs font-semibold text-slate-800">{assignment.role.name} <span className={assignment.isEffective ? "text-emerald-700" : "text-slate-500"}>· {assignment.isEffective ? "Effective" : assignment.isRevoked ? "Revoked" : "Not currently effective"}</span></p>
                              <p className="mt-0.5 text-[11px] text-slate-500">Assigned {new Date(assignment.assignedAt).toLocaleString()}</p>
                              {assignment.revokedAt && <p className="mt-0.5 text-[11px] text-slate-500">Revoked {new Date(assignment.revokedAt).toLocaleString()}</p>}
                              {assignment.revocationReason && <p className="mt-1 text-[11px] leading-4 text-slate-600">{assignment.revocationReason}</p>}
                            </li>)}
                            {membershipHistories[member.id].roleAssignments.length === 0 && <li className="text-xs text-slate-500">No operational role assignments recorded.</li>}
                          </ol>
                        </div>
                      </div>}
                    </div>}
                    {member.status === "pending" && member.user?.id === user?.id && <div className="mt-3 flex justify-end"><button disabled={saving} onClick={async () => { setSaving(true); setError(""); setNotice(""); try { await organizationApi.acceptInvitation(organizationId, member.id); await reload(); setNotice("You have joined this organization."); } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to accept this invitation."); } finally { setSaving(false); } }} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50">Accept invitation</button></div>}
                    {canManage && member.status === "active" && member.governancePosition !== "founding_owner" && <div className="mt-3 flex justify-end"><button disabled={saving} onClick={() => void changeStatus(member, "suspended")} className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50">Suspend member</button><button disabled={saving} onClick={() => void changeStatus(member, "removed")} className="ml-2 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Remove</button></div>}
                    {canManage && member.status === "suspended" && <div className="mt-3 flex justify-end"><button disabled={saving} onClick={() => void changeStatus(member, "active")} className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50">Reactivate member</button></div>}
                  </article>)}
                  {members.length === 0 && <p className="rounded-xl bg-slate-50 p-6 text-sm text-slate-500">No membership records were found.</p>}
                </div>
              </section>
            </div>
            {workspace.permissions.includes("organization.roles.read") && (
              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-lg font-semibold">Organization roles & permissions</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-500">System roles are centrally controlled. Asset Managers can create organization-specific custom roles and configure their organization-scoped permissions. Governance, membership administration, department administration and Marketplace representation controls cannot be delegated through custom roles. Separation-of-duties combinations are rejected by the backend.</p>
                </div>
                {canManageRoles && <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50/40 p-4">
                  <h3 className="text-sm font-semibold text-teal-950">Create organization-specific role</h3>
                  <p className="mt-1 text-xs leading-5 text-teal-900">Custom roles are limited to this organization. They cannot alter centrally defined system-role permission mappings.</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <label className="text-xs font-semibold text-slate-600">Role key<input value={customRoleKey} onChange={(event) => setCustomRoleKey(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))} maxLength={80} placeholder="store_operator" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-slate-600">Display name<input value={customRoleName} onChange={(event) => setCustomRoleName(event.target.value)} maxLength={120} placeholder="Store Operator" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-slate-600">Description<input value={customRoleDescription} onChange={(event) => setCustomRoleDescription(event.target.value)} maxLength={1000} placeholder="Optional responsibilities" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-slate-600 sm:col-span-3">Reason for creating this role<textarea value={customRoleReason} onChange={(event) => setCustomRoleReason(event.target.value)} maxLength={1000} rows={2} placeholder="Explain the operational need for this custom role." className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
                  </div>
                  <button disabled={saving || customRoleKey.trim().length < 2 || customRoleName.trim().length < 2 || customRoleReason.trim().length < 5} onClick={() => void createCustomRole()} className="mt-3 rounded-lg bg-teal-800 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Create custom role</button>
                </div>}
                <div className="mt-5 grid gap-3 md:grid-cols-2">
                  <article className="rounded-xl border border-violet-200 bg-violet-50/40 p-4 md:col-span-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-violet-950">Founding Owner</h3>
                      <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">Governance appointment · not an operational role</span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-violet-900">The Founding Owner can oversee organization governance, manage membership and appoint operational roles, and control Marketplace participation and representation. This appointment does not automatically grant asset registration, custody, maintenance, transfer or disposal permissions.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {["organization.overview.read", "organization.governance.read", "organization.governance.manage", "organization.members.read", "organization.members.manage", "organization.roles.read", "organization.roles.manage", "organization.marketplace.participation.manage", "organization.marketplace.representatives.manage"].map((key) => <code key={key} className="rounded bg-white px-2 py-1 text-[10px] text-violet-800">{key}</code>)}
                    </div>
                  </article>
                  {roleCatalog.map((role) => (
                    <details key={role.id} className="rounded-xl border border-slate-200 p-4">
                      <summary className="cursor-pointer list-none">
                        <span className="flex items-start justify-between gap-3">
                          <span>
                            <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">{role.name}{(role.key === "organization_admin" || role.key === "organization_member") && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Legacy · existing assignments only</span>}</span>
                            <span className="mt-1 block text-xs text-slate-500">{role.description ?? "No additional description."}</span>
                          </span>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">{role.permissions.length} permissions</span>
                        </span>
                      </summary>
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                        {role.permissions.map((permission) => (
                          <div key={permission.key}>
                            <p className="text-xs font-semibold text-slate-800">{permission.name}</p>
                            <p className="mt-0.5 text-xs leading-5 text-slate-500">{permission.description}</p>
                            <code className="mt-1 block text-[10px] text-slate-400">{permission.key}</code>
                          </div>
                        ))}
                        {role.permissions.length === 0 && <p className="text-xs text-slate-500">No permissions are currently assigned.</p>}
                        {!role.isSystem && canManageRoles && <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                          <button onClick={() => beginEditRole(role)} className="rounded-lg border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-800">Edit permissions</button>
                          <button onClick={() => void deactivateCustomRole(role)} disabled={saving} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Deactivate custom role</button>
                        </div>}
                      </div>
                    </details>
                  ))}
                </div>
                {editingRoleId && canManageRoles && <section className="mt-5 rounded-xl border border-teal-200 bg-teal-50/30 p-4 md:col-span-2">
                  <h3 className="text-sm font-semibold text-teal-950">Configure custom role permissions</h3>
                  <p className="mt-1 text-xs leading-5 text-teal-900">Select only the permissions needed for this role. Reserved governance and administration permissions are intentionally unavailable.</p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {permissionCatalog.map((permission) => {
                      const reserved = ["organization.roles.manage", "organization.governance.manage", "organization.members.manage", "organization.departments.manage", "organization.departments.assign", "organization.marketplace.participation.manage", "organization.marketplace.representatives.manage"].includes(permission.key);
                      const checked = editingPermissionKeys.includes(permission.key);
                      return <label key={permission.key} className={"flex gap-2 rounded-lg border p-3 " + (reserved ? "border-slate-100 bg-slate-100/70 opacity-60" : "border-slate-200 bg-white")}>
                        <input type="checkbox" checked={checked} disabled={reserved} onChange={(event) => setEditingPermissionKeys((current) => event.target.checked ? [...current, permission.key] : current.filter((key) => key !== permission.key))} className="mt-0.5 h-4 w-4 accent-teal-700" />
                        <span className="min-w-0"><span className="block text-xs font-semibold text-slate-800">{permission.name}</span><span className="mt-0.5 block text-[11px] leading-4 text-slate-500">{permission.description}</span><code className="mt-1 block break-all text-[10px] text-slate-400">{permission.key}</code></span>
                      </label>;
                    })}
                  </div>
                  <label className="mt-4 block text-xs font-semibold text-slate-600">Reason for permission change<textarea value={permissionChangeReason} onChange={(event) => setPermissionChangeReason(event.target.value)} rows={2} maxLength={1000} placeholder="Explain why this role needs the selected permissions." className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
                  <div className="mt-3 flex flex-wrap gap-2"><button disabled={saving || permissionChangeReason.trim().length < 5} onClick={() => void saveCustomRolePermissions()} className="rounded-lg bg-teal-800 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Save permission set</button><button onClick={() => { setEditingRoleId(null); setEditingPermissionKeys([]); setPermissionChangeReason(""); }} className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700">Cancel</button></div>
                </section>}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
