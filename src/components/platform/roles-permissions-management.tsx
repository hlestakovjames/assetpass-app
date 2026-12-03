"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DataPanel, ErrorNotice, PlatformAdminFrame } from "./platform-admin-frame";
import { MarketplaceAdministratorManagement } from "./marketplace-administrator-management";
import {
  platformApi,
  type PlatformPermission,
  type PlatformRoleAssignment,
  type PlatformRoleDefinition,
  type PlatformRoleCandidate,
} from "@/features/platform/platform-api";

export function RolesPermissionsManagement() {
  const [users, setUsers] = useState<PlatformRoleCandidate[]>([]);
  const [roles, setRoles] = useState<PlatformRoleDefinition[]>([]);
  const [assignments, setAssignments] = useState<PlatformRoleAssignment[]>([]);
  const [permissions, setPermissions] = useState<PlatformPermission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [assignUserId, setAssignUserId] = useState("");
  const [assignRole, setAssignRole] = useState("");
  const [assignmentReason, setAssignmentReason] = useState("");
  const [revocationReason, setRevocationReason] = useState("");
  const [permissionChangeReason, setPermissionChangeReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [directoryAccessBlocked, setDirectoryAccessBlocked] = useState(false);
  const [notice, setNotice] = useState("");

  const selectedAssignment = useMemo(
    () => assignments.find((item) => item.id === selectedRoleId) ?? null,
    [assignments, selectedRoleId],
  );
  const platformPermissions = useMemo(
    () => permissions.filter((permission) => permission.scope === "platform"),
    [permissions],
  );
  const assignableRoles = useMemo(
    () => roles.filter((item) => item.role !== "Global Administrator"),
    [roles],
  );
  const eligibleUsers = useMemo(
    () => users.filter((user) => user.status === "active" && Boolean(user.emailVerifiedAt)),
    [users],
  );

  async function reload() {
    const [nextUsers, nextRoles, nextAssignments, nextPermissions] = await Promise.all([
      platformApi.roleCandidates(),
      platformApi.roleCatalog(),
      platformApi.roleAssignments(),
      platformApi.permissions(),
    ]);
    setUsers(nextUsers);
    setRoles(nextRoles);
    setAssignments(nextAssignments);
    setPermissions(nextPermissions);
    setDirectoryAccessBlocked(false);
    setSelectedRoleId((current) =>
      nextAssignments.some((item) => item.id === current)
        ? current
        : nextAssignments[0]?.id ?? "",
    );
    return nextAssignments;
  }

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      platformApi.roleCandidates(),
      platformApi.roleCatalog(),
      platformApi.roleAssignments(),
      platformApi.permissions(),
    ]).then((results) => {
      if (!active) return;
      const [userResult, roleResult, assignmentResult, permissionResult] = results;
      if (roleResult.status === "fulfilled") {
        setRoles(roleResult.value);
        setAssignRole(roleResult.value.find((item) => item.role === "Central Platform Administrator")?.role
          ?? roleResult.value.find((item) => item.role !== "Global Administrator")?.role
          ?? "");
      }
      if (permissionResult.status === "fulfilled") setPermissions(permissionResult.value);
      if (userResult.status === "fulfilled" && assignmentResult.status === "fulfilled") {
        setUsers(userResult.value);
        setAssignments(assignmentResult.value);
        setDirectoryAccessBlocked(false);
        const firstDelegated = assignmentResult.value.find((item) => item.role !== "Global Administrator");
        setSelectedRoleId(firstDelegated?.id ?? assignmentResult.value[0]?.id ?? "");
        const firstEligible = userResult.value.find((user) => user.status === "active" && Boolean(user.emailVerifiedAt));
        setAssignUserId(firstEligible?.id ?? "");
      } else {
        setUsers([]);
        setAssignments([]);
        const failure = userResult.status === "rejected" ? userResult.reason
          : assignmentResult.status === "rejected" ? assignmentResult.reason : null;
        if (failure) {
          const message = failure instanceof Error ? failure.message : "Unable to load protected platform user identities.";
          setError(message);
          setDirectoryAccessBlocked(/grant|sensitive access/i.test(message));
        }
      }
      const catalogueFailure = roleResult.status === "rejected" ? roleResult.reason
        : permissionResult.status === "rejected" ? permissionResult.reason : null;
      if (catalogueFailure) {
        setError(catalogueFailure instanceof Error ? catalogueFailure.message : "Unable to load platform role and permission catalogues.");
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const selectedAssignmentId = selectedAssignment?.id;
  const selectedAssignmentRole = selectedAssignment?.role;

  useEffect(() => {
    if (!selectedAssignmentId || selectedAssignmentRole === "Global Administrator") return;
    let active = true;
    platformApi.roleAssignmentPermissions(selectedAssignmentId)
      .then((grants) => { if (active) setSelectedKeys(grants.map((grant) => grant.key)); })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Unable to load delegated permissions."));
    return () => { active = false; };
  }, [selectedAssignmentId, selectedAssignmentRole]);

  function togglePermission(key: string, checked: boolean) {
    setSelectedKeys((current) => checked
      ? [...new Set([...current, key])]
      : current.filter((item) => item !== key));
  }

  async function assignPlatformRole() {
    if (!assignUserId || !assignRole || !assignmentReason.trim()) {
      setError("Choose an active user, a platform role and provide an assignment reason.");
      return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      const created = await platformApi.assignRole(assignUserId, assignRole, assignmentReason.trim());
      const nextAssignments = await reload();
      setSelectedRoleId(created.id);
      setAssignmentReason("");
      setNotice(`${created.role} assigned. Platform permissions remain explicitly delegated and least-privilege.`);
      if (!nextAssignments.some((item) => item.id === created.id)) setSelectedRoleId(created.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to assign the platform role.");
    } finally { setSaving(false); }
  }

  async function revokePlatformRole(assignment: PlatformRoleAssignment) {
    if (assignment.role === "Global Administrator") return;
    const reason = revocationReason.trim();
    if (!reason) { setError("Provide a reason before revoking this platform role."); return; }
    if (!window.confirm(`Revoke ${assignment.role} for ${assignment.user?.fullName ?? "this user"}?`)) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await platformApi.revokeRole(assignment.id, reason);
      setRevocationReason("");
      await reload();
      setNotice(`${assignment.role} assignment revoked.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to revoke the platform role.");
    } finally { setSaving(false); }
  }

  async function savePermissions() {
    if (!selectedAssignment || selectedAssignment.role === "Global Administrator") return;
    setSaving(true); setError(""); setNotice("");
    try {
      if (!permissionChangeReason.trim()) {
        setError("Provide a reason for changing delegated platform permissions.");
        return;
      }
      await platformApi.replaceRoleAssignmentPermissions(selectedAssignment.id, selectedKeys, permissionChangeReason.trim());
      await reload();
      setPermissionChangeReason("");
      setNotice("Delegated platform permissions saved and audited.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save delegated permissions.");
    } finally { setSaving(false); }
  }

  return (
    <PlatformAdminFrame
      title="Roles & permissions"
      description="Manage the complete platform role hierarchy and explicitly delegated platform permissions. Global Administrator authority is protected by the governance process; organisation roles never grant platform access."
    >
      {error && (
        <div className="mb-5">
          <ErrorNotice message={error} />
          {/grant|sensitive access/i.test(error) && (
            <p className="mt-2 text-sm text-slate-600">
              Platform user identities require a separate approved directory-access grant.{" "}
              <Link href="/platform/users" className="font-semibold text-teal-700 underline">Open Global User Management to request access</Link>.
            </p>
          )}
        </div>
      )}
      {notice && <div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <DataPanel>
            <h2 className="text-lg font-semibold">Platform role hierarchy</h2>
            <p className="mt-1 text-sm text-slate-500">Role titles establish responsibility boundaries, not automatic permission inheritance.</p>
            <ol className="mt-4 space-y-3">
              {roles.map((role) => (
                <li key={role.role} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold">{role.level}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{role.role}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">{role.description}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </DataPanel>

          <DataPanel>
            <h2 className="text-lg font-semibold">Assign a platform role</h2>
            <p className="mt-1 text-sm text-slate-500">Only the Global Administrator can create or revoke delegated platform appointments. Global Administrator itself can only be appointed through protected governance.</p>
            <label className="mt-4 block">
              <span className="text-xs font-medium text-slate-600">Active user</span>
              <select value={assignUserId} onChange={(event) => setAssignUserId(event.target.value)} disabled={saving || loading} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">Select a user</option>
                {eligibleUsers.map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
              </select>
            </label>
            <label className="mt-3 block">
              <span className="text-xs font-medium text-slate-600">Platform role</span>
              <select value={assignRole} onChange={(event) => setAssignRole(event.target.value)} disabled={saving || loading} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                {assignableRoles.map((role) => <option key={role.role} value={role.role}>{role.role}</option>)}
              </select>
            </label>
            <label className="mt-3 block">
              <span className="text-xs font-medium text-slate-600">Reason for assignment</span>
              <textarea value={assignmentReason} onChange={(event) => setAssignmentReason(event.target.value)} maxLength={500} rows={3} placeholder="Describe the delegated responsibility…" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <button disabled={saving || loading || !assignUserId || !assignRole || !assignmentReason.trim()} onClick={() => void assignPlatformRole()} className="mt-3 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Please wait…" : "Assign platform role"}</button>
          </DataPanel>
        </div>

        <div className="space-y-5">
          <DataPanel>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Active platform assignments</h2>
                <p className="mt-1 text-sm text-slate-500">Every appointment is separately recorded and audited.</p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{assignments.length} assignments</span>
            </div>
            {loading ? <p className="py-8 text-sm text-slate-500">Loading platform assignments…</p> : (
              <div className="mt-4 space-y-3">
                {assignments.map((assignment) => (
                  <article key={assignment.id} className={`rounded-xl border p-3 ${selectedRoleId === assignment.id ? "border-teal-500 bg-teal-50/40" : "border-slate-200"}`}>
                    <button onClick={() => setSelectedRoleId(assignment.id)} className="w-full text-left">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{assignment.role}</span>
                        <span className="text-xs text-slate-500">{assignment.role === "Global Administrator" ? "Full operational authority" : `${assignment.permissionKeys.length} delegated permissions`}</span>
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">{assignment.user?.fullName ?? "User unavailable"}</span>
                      {assignment.reason && <span className="mt-1 block text-xs text-slate-400">Reason: {assignment.reason}</span>}
                    </button>
                  </article>
                ))}
                {assignments.length === 0 && (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                    {directoryAccessBlocked
                      ? "Request approved platform user-directory access to view existing assignments."
                      : "No platform role assignments are currently recorded."}
                  </p>
                )}
              </div>
            )}
          </DataPanel>

          <DataPanel>
            {!selectedAssignment ? (
              <p className="py-8 text-sm text-slate-500">Select an assignment to manage its delegated permissions.</p>
            ) : selectedAssignment.role === "Global Administrator" ? (
              <>
                <h2 className="text-lg font-semibold">Global Administrator</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">This is the highest platform authority and retains the complete registered platform operational permission set. It cannot be edited or revoked here. Private individual and organisation records remain subject to separate purpose-bound controls.</p>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Delegated permissions</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedAssignment.role} · {selectedAssignment.user?.fullName ?? "Selected user"}</p>
                {selectedAssignment.role === "Department/Business Unit Manager" && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Until platform department scoping is implemented, this role is limited to aggregate overview and asset analytics permissions. The API rejects broader grants.</p>}
                <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {platformPermissions.map((permission) => (
                    <label key={permission.key} className="flex cursor-pointer items-start gap-3 p-4 hover:bg-slate-50">
                      <input type="checkbox" checked={selectedKeys.includes(permission.key)} disabled={selectedAssignment.role === "Department/Business Unit Manager" && !["platform.overview.view", "platform.analytics.assets.view"].includes(permission.key)} onChange={(event) => togglePermission(permission.key, event.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300 accent-teal-700 disabled:cursor-not-allowed disabled:opacity-40" />
                      <span>
                        <span className="block text-sm font-semibold">{permission.name}</span>
                        <span className="mt-1 block text-xs text-slate-500">{permission.description}</span>
                        <code className="mt-2 block text-xs text-slate-400">{permission.key}</code>
                      </span>
                    </label>
                  ))}
                </div>
                <label className="mt-5 block"><span className="text-xs font-medium text-slate-600">Reason for permission change</span><textarea value={permissionChangeReason} onChange={(event) => setPermissionChangeReason(event.target.value)} rows={2} maxLength={500} placeholder="Explain why these permissions are required…" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-slate-500">{selectedKeys.length} permission(s) selected</p>
                  <button disabled={saving || !permissionChangeReason.trim()} onClick={() => void savePermissions()} className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save permissions"}</button>
                </div>
                <div className="mt-6 border-t border-slate-200 pt-5">
                  <label className="block"><span className="text-xs font-medium text-slate-600">Revocation reason</span><textarea value={revocationReason} onChange={(event) => setRevocationReason(event.target.value)} rows={2} maxLength={500} placeholder="Required for revocation…" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
                  <button disabled={saving || !revocationReason.trim()} onClick={() => void revokePlatformRole(selectedAssignment)} className="mt-3 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Revoke this role assignment</button>
                </div>
              </>
            )}
          </DataPanel>
        </div>
      </div>
      <MarketplaceAdministratorManagement />
    </PlatformAdminFrame>
  );
}
