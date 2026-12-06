"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DataPanel,
  ErrorNotice,
  PlatformAdminFrame,
  StatusPill,
} from "./platform-admin-frame";
import { platformApi, type PlatformUser, type PlatformSensitiveAccessGrant } from "@/features/platform/platform-api";
import { useAuth } from "@/features/authentication/auth-provider";

const USER_DIRECTORY_RESOURCE_ID = "00000000-0000-4000-8000-000000000001";

export function UserManagement() {
  const { user } = useAuth();
  const isGlobalAdministrator = user?.platformRoles.includes("Global Administrator") ?? false;
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [directoryAuthorized, setDirectoryAuthorized] = useState(false);
  const [directoryAccessRequest, setDirectoryAccessRequest] = useState<PlatformSensitiveAccessGrant | null>(null);
  const [accessRequests, setAccessRequests] = useState<PlatformSensitiveAccessGrant[]>([]);
  const [purpose, setPurpose] = useState("legal_compliance");
  const [caseReference, setCaseReference] = useState("");
  const [accessReason, setAccessReason] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(15);

  useEffect(() => {
    let active = true;
    Promise.all([
      platformApi.mySensitiveAccessRequests().catch(() => [] as PlatformSensitiveAccessGrant[]),
      platformApi.sensitiveAccessRequests().catch(() => [] as PlatformSensitiveAccessGrant[]),
    ]).then(async ([mine, queue]) => {
      if (!active) return;
      const current = mine.find((item) => item.resourceType === "platform_user_directory" && item.resourceId === USER_DIRECTORY_RESOURCE_ID) ?? null;
      setDirectoryAccessRequest(current);
      setAccessRequests(queue);
      // The backend grants Global Administrators standing access to ordinary
      // platform directories; do not make the UI wait for a temporary grant.
      if (isGlobalAdministrator) {
        const records = await platformApi.users();
        if (active) { setUsers(records); setDirectoryAuthorized(true); }
        return;
      }
      if (current?.status === "approved") {
        try {
          const records = await platformApi.users();
          if (active) { setUsers(records); setDirectoryAuthorized(true); }
        } catch (cause) {
          if (active) setError(cause instanceof Error ? cause.message : "The approved directory grant is not active.");
        }
      }
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Unable to check sensitive-access status.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isGlobalAdministrator]);

  async function loadDirectory() {
    setLoading(true); setError("");
    try { setUsers(await platformApi.users()); setDirectoryAuthorized(true); }
    catch (cause) { setDirectoryAuthorized(false); setUsers([]); setError(cause instanceof Error ? cause.message : "A current approved sensitive-access grant is required."); }
    finally { setLoading(false); }
  }

  async function requestDirectoryAccess() {
    if (caseReference.trim().length < 3 || accessReason.trim().length < 5) {
      setError("Enter a case reference and a reason of at least five characters.");
      return;
    }
    setLoading(true); setError("");
    try {
      const created = await platformApi.requestSensitiveAccess({
        resourceType: "platform_user_directory",
        resourceId: USER_DIRECTORY_RESOURCE_ID,
        organizationId: null,
        purpose,
        caseReference: caseReference.trim(),
        reason: accessReason.trim(),
        durationMinutes,
      });
      setDirectoryAccessRequest(created);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to request user-directory access."); }
    finally { setLoading(false); }
  }

  async function refreshDirectoryAccess() {
    setLoading(true); setError("");
    try {
      const mine = await platformApi.mySensitiveAccessRequests();
      const current = mine.find((item) => item.resourceType === "platform_user_directory" && item.resourceId === USER_DIRECTORY_RESOURCE_ID) ?? null;
      setDirectoryAccessRequest(current);
      if (current?.status === "approved") await loadDirectory();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to refresh access status."); }
    finally { setLoading(false); }
  }

  async function decideSensitiveAccess(grant: PlatformSensitiveAccessGrant, decision: "approve" | "deny") {
    const why = window.prompt("Reason for this independent sensitive-access decision:")?.trim();
    if (!why || why.length < 5) return;
    try {
      if (decision === "approve") await platformApi.approveSensitiveAccess(grant.id, why);
      else await platformApi.denySensitiveAccess(grant.id, why);
      setAccessRequests(await platformApi.sensitiveAccessRequests());
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to decide this access request."); }
  }

  useEffect(() => {
    if (!directoryAuthorized || !directoryAccessRequest?.expiresAt) return;
    const remaining = Date.parse(directoryAccessRequest.expiresAt) - Date.now();
    const timeout = window.setTimeout(() => {
      setUsers([]);
      setDirectoryAuthorized(false);
      setError("Your approved user-directory access has expired. Request a new grant to continue.");
    }, Math.max(remaining, 0));
    return () => window.clearTimeout(timeout);
  }, [directoryAuthorized, directoryAccessRequest?.expiresAt]);

  const filtered = useMemo(() => users.filter((user) =>
    [user.fullName, user.email, user.status, user.emailVerificationRequired ? "verification required" : "legacy account", ...user.platformRoles]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  ), [users, query]);

  const verificationRequiredCount = users.filter((user) => user.emailVerificationRequired && !user.emailVerifiedAt).length;
  const legacyUnverifiedCount = users.filter((user) => !user.emailVerificationRequired && !user.emailVerifiedAt).length;
  // Legacy pending organisation-evidence requests from the Global Administrator
  // predate standing evidence-review authority. Keep them in the backend audit
  // history, but do not present them as awaiting a second approver.
  const visiblePendingAccessRequests = accessRequests.filter((item) =>
    item.status === "pending" && !(
      isGlobalAdministrator &&
      item.requesterUserId === user?.id &&
      item.resourceType === "organization_evidence"
    ),
  );

  return (
    <PlatformAdminFrame
      title="User management"
      description="View the global AssetPass account directory. New registrations activate automatically after email verification; no routine administrator approval is required. Existing unverified accounts are retained pending impact review. Organisation membership and organisation review remain separate."
    >
      {error && <div className="mb-5"><ErrorNotice message={error} /></div>}
      {visiblePendingAccessRequests.length > 0 && (
        <DataPanel>
          <h2 className="text-lg font-semibold">Sensitive-access approval queue</h2>
          <p className="mt-1 text-sm text-slate-500">Requests require independent approval. A Global Administrator cannot approve their own request.</p>
          <div className="mt-4 space-y-3">
            {visiblePendingAccessRequests.map((item) => (
              <article key={item.id} className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-semibold">{item.resourceType === "platform_user_directory" ? "Platform user directory" : item.resourceType === "platform_organization_directory" ? "Platform organization directory" : "Organization evidence · " + item.organizationId}</p>
                <p className="mt-2 text-xs text-slate-600">Purpose: {item.purpose.replaceAll("_", " ")} · Case: {item.caseReference} · Duration: {item.requestedDurationMinutes} minutes</p>
                <p className="mt-1 text-xs leading-5 text-slate-600">{item.reason}</p>
                {item.requesterUserId === user?.id
                  ? <p className="mt-3 text-xs text-amber-700">You requested this access. Another authorized security approver must decide it.</p>
                  : <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => void decideSensitiveAccess(item, "approve")} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white">Approve</button><button onClick={() => void decideSensitiveAccess(item, "deny")} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700">Deny</button></div>}
              </article>
            ))}
          </div>
        </DataPanel>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <DataPanel>
          <p className="text-sm text-slate-500">Accounts returned</p>
          <p className="mt-2 text-3xl font-semibold">{users.length}</p>
        </DataPanel>
        <DataPanel>
          <p className="text-sm text-slate-500">Awaiting email verification</p>
          <p className="mt-2 text-3xl font-semibold">{verificationRequiredCount}</p>
        </DataPanel>
        <DataPanel>
          <p className="text-sm text-slate-500">Legacy unverified accounts</p>
          <p className="mt-2 text-3xl font-semibold">{legacyUnverifiedCount}</p>
        </DataPanel>
        <DataPanel>
          <p className="text-sm text-slate-500">Active accounts</p>
          <p className="mt-2 text-3xl font-semibold">{users.filter((user) => user.status === "active").length}</p>
        </DataPanel>
      </div>

      {!directoryAuthorized && !isGlobalAdministrator && (
        <DataPanel>
          <h2 className="text-lg font-semibold">Purpose-bound user directory access</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">The global user directory contains private account information. Access requires a case-referenced request, independent approval and a 5–30 minute expiry window. Global Administrator status alone does not bypass this control.</p>
          {directoryAccessRequest && <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">Latest request: <strong>{directoryAccessRequest.status.replaceAll("_", " ")}</strong>{directoryAccessRequest.expiresAt ? " · Expires " + new Date(directoryAccessRequest.expiresAt).toLocaleTimeString() : ""}</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Purpose<select value={purpose} onChange={(event) => setPurpose(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"><option value="legal_compliance">Legal compliance</option><option value="security_incident">Security incident</option><option value="fraud_investigation">Fraud investigation</option><option value="dispute_resolution">Dispute resolution</option><option value="user_support">User support</option><option value="data_subject_request">Data subject request</option></select></label>
            <label className="text-xs font-semibold text-slate-600">Access duration<select value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"><option value={5}>5 minutes</option><option value={15}>15 minutes</option><option value={30}>30 minutes</option></select></label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Case / ticket reference<input value={caseReference} onChange={(event) => setCaseReference(event.target.value)} maxLength={150} placeholder="e.g. SECURITY-2026-001" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Reason<textarea value={accessReason} onChange={(event) => setAccessReason(event.target.value)} maxLength={2000} rows={3} placeholder="Explain why access to the user directory is required." className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button disabled={loading || caseReference.trim().length < 3 || accessReason.trim().length < 5 || directoryAccessRequest?.status === "pending"} onClick={() => void requestDirectoryAccess()} className="rounded-lg bg-violet-800 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Request directory access</button>
            <button disabled={loading || !directoryAccessRequest} onClick={() => void refreshDirectoryAccess()} className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-50">Refresh approval</button>
            <button disabled={loading || directoryAccessRequest?.status !== "approved"} onClick={() => void loadDirectory()} className="rounded-lg border border-teal-300 px-4 py-2.5 text-xs font-semibold text-teal-800 disabled:opacity-50">Load user directory</button>
          </div>
        </DataPanel>
      )}
      {directoryAuthorized && <DataPanel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Global user directory</h2>
            <p className="mt-1 text-sm text-slate-500">
              New registrations remain inactive until their email is verified. Existing unverified accounts are not forcibly locked out by this rollout. Password hashes and authentication secrets are never returned.
            </p>
          </div>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email, status or role"
            aria-label="Search platform users"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
          />
        </div>

        {loading ? (
          <p className="py-12 text-center text-sm text-slate-500">Loading users…</p>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No matching accounts.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-3">Account</th>
                  <th className="px-3 py-3">Platform role</th>
                  <th className="px-3 py-3">Email verification</th>
                  <th className="px-3 py-3">Account access</th>
                  <th className="px-3 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((user) => (
                  <tr key={user.id}>
                    <td className="px-3 py-4">
                      <p className="font-semibold">{user.fullName}</p>
                      <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                    </td>
                    <td className="px-3 py-4">
                      {user.platformRoles.length
                        ? user.platformRoles.join(", ")
                        : <span className="text-slate-400">Standard user</span>}
                    </td>
                    <td className="px-3 py-4">
                      <StatusPill status={user.emailVerifiedAt ? "verified" : user.emailVerificationRequired ? "verification required" : "legacy unverified"} />
                    </td>
                    <td className="px-3 py-4"><StatusPill status={user.status} /></td>
                    <td className="px-3 py-4 text-slate-600">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs leading-5 text-slate-500">
          New accounts become active after email verification. This directory is read-only; organisation review and membership are managed separately. Existing unverified accounts remain unaffected until their rollout impact is reviewed.
        </p>
      </DataPanel>}

    </PlatformAdminFrame>
  );
}
