"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DataPanel, ErrorNotice, PlatformAdminFrame, StatusPill } from "./platform-admin-frame";
import { platformApi, type OrganizationStatus, type PlatformOrganization, type PlatformOrganizationEvidenceBundle, type PlatformSensitiveAccessGrant } from "@/features/platform/platform-api";
import { useAuth } from "@/features/authentication/auth-provider";

const ORGANIZATION_DIRECTORY_RESOURCE_ID = "00000000-0000-4000-8000-000000000002";

export function OrganizationManagement({ pendingOnly = false }: { pendingOnly?: boolean }) {
  const { user } = useAuth();
  const isGlobalAdministrator = user?.platformRoles.includes("Global Administrator") ?? false;
  // The backend PlatformPermissionGuard grants Global Administrators all registered
  // platform operational permissions. Keep the UI consistent with that authority;
  // the API remains the enforcement point for every decision.
  const canReviewOrganizations = isGlobalAdministrator || Boolean(
    user?.platformPermissions.includes("platform.organizations.read") &&
    user.platformPermissions.includes("platform.organizations.review"),
  );
  const canApproveSensitiveAccess = user?.platformPermissions.includes("platform.sensitive_access.approve") ?? false;
  const [organizations, setOrganizations] = useState<PlatformOrganization[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | OrganizationStatus>(pendingOnly ? "pending_review" : "all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [evidenceOrganization, setEvidenceOrganization] = useState<PlatformOrganization | null>(null);
  const [evidenceBundle, setEvidenceBundle] = useState<PlatformOrganizationEvidenceBundle | null>(null);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState("");
  const [evidenceBusyId, setEvidenceBusyId] = useState("");
  const [downloadUrls, setDownloadUrls] = useState<Record<string, string>>({});
  const [accessRequests, setAccessRequests] = useState<PlatformSensitiveAccessGrant[]>([]);
  const [accessRequest, setAccessRequest] = useState<PlatformSensitiveAccessGrant | null>(null);
  const [accessPurpose, setAccessPurpose] = useState("legal_compliance");
  const [caseReference, setCaseReference] = useState("");
  const [accessReason, setAccessReason] = useState("");
  const [accessDuration, setAccessDuration] = useState(15);
  const [directoryAuthorized, setDirectoryAuthorized] = useState(false);
  const [directoryAccessRequest, setDirectoryAccessRequest] = useState<PlatformSensitiveAccessGrant | null>(null);
  const [directoryPurpose, setDirectoryPurpose] = useState("legal_compliance");
  const [directoryCaseReference, setDirectoryCaseReference] = useState("");
  const [directoryReason, setDirectoryReason] = useState("");
  const [directoryDuration, setDirectoryDuration] = useState(15);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setOrganizations(await platformApi.organizations());
      setDirectoryAuthorized(true);
    } catch (e) {
      setDirectoryAuthorized(false);
      setOrganizations([]);
      setError(e instanceof Error ? e.message : "Unable to load organizations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadDirectory = async () => {
      try {
        // Global Administrators have standing access to the ordinary directory.
        // Do not make that access depend on a sensitive-access request lookup.
        if (isGlobalAdministrator) {
          const records = await platformApi.organizations();
          if (active) { setOrganizations(records); setDirectoryAuthorized(true); }
          return;
        }
        const mine = await platformApi.mySensitiveAccessRequests().catch(() => [] as PlatformSensitiveAccessGrant[]);
        if (!active) return;
        const current = mine.find((item) => item.resourceType === "platform_organization_directory" && item.resourceId === ORGANIZATION_DIRECTORY_RESOURCE_ID) ?? null;
        setDirectoryAccessRequest(current);
        if (current?.status === "approved") {
          try {
            const records = await platformApi.organizations();
            if (active) { setOrganizations(records); setDirectoryAuthorized(true); }
          } catch (cause) {
            if (active) setError(cause instanceof Error ? cause.message : "The approved organization-directory grant is not active.");
          }
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load organizations.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadDirectory();
    return () => { active = false; };
  }, [isGlobalAdministrator]);

  useEffect(() => {
    let active = true;
    platformApi.sensitiveAccessRequests()
      .then((requests) => { if (active) setAccessRequests(requests); })
      .catch(() => { /* Users without the sensitive-access audit permission do not see this queue. */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (isGlobalAdministrator || !directoryAuthorized || !directoryAccessRequest?.expiresAt) return;
    const remaining = Date.parse(directoryAccessRequest.expiresAt) - Date.now();
    const timeout = window.setTimeout(() => {
      setOrganizations([]);
      setDirectoryAuthorized(false);
      setEvidenceOrganization(null);
      setEvidenceBundle(null);
      setDownloadUrls({});
      setError("Your approved organization-directory access has expired. Request a new grant to continue.");
    }, Math.max(remaining, 0));
    return () => window.clearTimeout(timeout);
  }, [isGlobalAdministrator, directoryAuthorized, directoryAccessRequest?.expiresAt]);

  useEffect(() => {
    if (isGlobalAdministrator || !evidenceBundle || !accessRequest?.expiresAt) return;
    const remaining = Date.parse(accessRequest.expiresAt) - Date.now();
    const timeout = window.setTimeout(() => {
      setEvidenceBundle(null);
      setDownloadUrls({});
      setEvidenceError("Your approved evidence access has expired. Request a new grant to continue.");
    }, Math.max(remaining, 0));
    return () => window.clearTimeout(timeout);
  }, [isGlobalAdministrator, evidenceBundle, accessRequest?.expiresAt]);

  const filtered = useMemo(() => organizations.filter((organization) => {
    const matchesStatus = statusFilter === "all" || organization.status === statusFilter;
    const term = query.trim().toLowerCase();
    const matchesQuery = !term || [organization.displayName, organization.legalName, organization.contactEmail, organization.registrationNumber, organization.category].some((value) => value?.toLowerCase().includes(term));
    return matchesStatus && matchesQuery;
  }), [organizations, query, statusFilter]);

  async function requestOrganizationDirectoryAccess() {
    if (directoryCaseReference.trim().length < 3 || directoryReason.trim().length < 5) {
      setError("Enter a case reference and a reason of at least five characters.");
      return;
    }
    setLoading(true); setError("");
    try {
      const created = await platformApi.requestSensitiveAccess({
        resourceType: "platform_organization_directory",
        resourceId: ORGANIZATION_DIRECTORY_RESOURCE_ID,
        organizationId: null,
        purpose: directoryPurpose,
        caseReference: directoryCaseReference.trim(),
        reason: directoryReason.trim(),
        durationMinutes: directoryDuration,
      });
      setDirectoryAccessRequest(created);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to request organization-directory access."); }
    finally { setLoading(false); }
  }

  async function refreshOrganizationDirectoryAccess() {
    setLoading(true); setError("");
    try {
      const mine = await platformApi.mySensitiveAccessRequests();
      const current = mine.find((item) => item.resourceType === "platform_organization_directory" && item.resourceId === ORGANIZATION_DIRECTORY_RESOURCE_ID) ?? null;
      setDirectoryAccessRequest(current);
      if (current?.status === "approved") await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to refresh organization-directory access."); }
    finally { setLoading(false); }
  }

  async function changeStatus(organization: PlatformOrganization, status: OrganizationStatus) {
    let note: string | undefined;
    if (status === "rejected") {
      note = window.prompt("Enter the reason for rejecting this registration:")?.trim();
      if (!note) return;
    } else if (status === "suspended" && !window.confirm(`Suspend ${organization.displayName}?`)) {
      return;
    }
    setBusyId(organization.id);
    setError("");
    try {
      const updated = await platformApi.reviewOrganization(organization.id, status, note);
      setOrganizations((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update organization.");
    } finally {
      setBusyId("");
    }
  }

  async function reconsiderRejected(organization: PlatformOrganization) {
    if (!isGlobalAdministrator) return;
    const reason = window.prompt("Explain why this rejected registration is being reconsidered and approved:")?.trim();
    if (!reason || reason.length < 5) return;
    setBusyId(organization.id);
    setError("");
    try {
      const updated = await platformApi.reconsiderRejectedOrganization(organization.id, reason);
      setOrganizations((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to reconsider this rejected registration.");
    } finally {
      setBusyId("");
    }
  }

  async function openEvidence(organization: PlatformOrganization) {
    setEvidenceOrganization(organization);
    setEvidenceBundle(null);
    setDownloadUrls({});
    setEvidenceError("");
    setEvidenceLoading(false);
    setAccessRequest(null);
    setCaseReference("");
    setAccessReason("");
    setAccessPurpose("legal_compliance");
    setAccessDuration(15);
    setError("");
    if (isGlobalAdministrator) {
      // The Global Administrator reviews the organisation's submitted evidence
      // directly as part of the single approval workflow; no second-person grant
      // request or independent security approval is required.
      setEvidenceLoading(true);
      try {
        setEvidenceBundle(await platformApi.organizationEvidence(organization.id));
      } catch (e) {
        setEvidenceError(e instanceof Error ? e.message : "Unable to load organisation evidence.");
      } finally {
        setEvidenceLoading(false);
      }
      return;
    }
    try {
      const requests = await platformApi.mySensitiveAccessRequests();
      setAccessRequest(requests.find((item) => item.organizationId === organization.id) ?? null);
    } catch (e) {
      setEvidenceError(e instanceof Error ? e.message : "Unable to check sensitive-access request status.");
    }
  }

  async function requestEvidenceAccess() {
    if (!evidenceOrganization || caseReference.trim().length < 3 || accessReason.trim().length < 5) {
      setEvidenceError("Enter a case reference and a reason of at least five characters.");
      return;
    }
    setEvidenceLoading(true); setEvidenceError("");
    try {
      const created = await platformApi.requestSensitiveAccess({
        resourceType: "organization_evidence", resourceId: evidenceOrganization.id,
        organizationId: evidenceOrganization.id, purpose: accessPurpose,
        caseReference: caseReference.trim(), reason: accessReason.trim(), durationMinutes: accessDuration,
      });
      setAccessRequest(created);
    } catch (e) {
      setEvidenceError(e instanceof Error ? e.message : "Unable to request sensitive evidence access.");
    } finally { setEvidenceLoading(false); }
  }

  async function refreshEvidenceAccess() {
    if (!evidenceOrganization) return;
    setEvidenceLoading(true); setEvidenceError("");
    try {
      const requests = await platformApi.mySensitiveAccessRequests();
      setAccessRequest(requests.find((item) => item.organizationId === evidenceOrganization.id) ?? null);
    } catch (e) {
      setEvidenceError(e instanceof Error ? e.message : "Unable to refresh sensitive-access status.");
    } finally { setEvidenceLoading(false); }
  }

  async function loadEvidence() {
    if (!evidenceOrganization) return;
    setEvidenceLoading(true); setEvidenceError("");
    try { setEvidenceBundle(await platformApi.organizationEvidence(evidenceOrganization.id)); }
    catch (e) { setEvidenceError(e instanceof Error ? e.message : "Unable to load organisation evidence."); }
    finally { setEvidenceLoading(false); }
  }

  async function decideSensitiveAccess(grant: PlatformSensitiveAccessGrant, decision: "approve" | "deny") {
    const why = window.prompt("Reason for this independent sensitive-access decision:")?.trim();
    if (!why || why.length < 5) return;
    try {
      if (decision === "approve") await platformApi.approveSensitiveAccess(grant.id, why);
      else await platformApi.denySensitiveAccess(grant.id, why);
      setAccessRequests(await platformApi.sensitiveAccessRequests());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to decide the sensitive-access request.");
    }
  }

  async function prepareEvidenceDownload(evidenceId: string) {
    if (!evidenceOrganization) return;
    setEvidenceBusyId(evidenceId);
    setError("");
    try {
      const result = await platformApi.organizationEvidenceDownload(evidenceOrganization.id, evidenceId);
      setDownloadUrls((current) => ({ ...current, [evidenceId]: result.downloadUrl }));
    } catch (e) {
      setEvidenceError(e instanceof Error ? e.message : "Unable to prepare a secure evidence download.");
    } finally {
      setEvidenceBusyId("");
    }
  }

  async function decideEvidence(evidenceId: string, decision: "accepted" | "rejected") {
    if (!evidenceOrganization || !evidenceBundle) return;
    const note = decision === "rejected"
      ? window.prompt("Enter the reason for rejecting this evidence:")?.trim()
      : window.prompt("Optional review note:")?.trim();
    if (decision === "rejected" && !note) return;
    setEvidenceBusyId(evidenceId);
    setError("");
    try {
      await platformApi.reviewOrganizationEvidence(evidenceOrganization.id, evidenceId, decision, note || undefined);
      setEvidenceBundle(await platformApi.organizationEvidence(evidenceOrganization.id));
    } catch (e) {
      setEvidenceError(e instanceof Error ? e.message : "Unable to record the evidence decision.");
    } finally {
      setEvidenceBusyId("");
    }
  }
  const counts = useMemo(() => ({
    total: organizations.length,
    pending: organizations.filter((item) => item.status === "pending_review").length,
    active: organizations.filter((item) => item.status === "active").length,
    suspended: organizations.filter((item) => item.status === "suspended").length,
  }), [organizations]);

  return (
    <PlatformAdminFrame
      title={pendingOnly ? "Registration reviews" : "Organization management"}
      description={pendingOnly
        ? "Review organization registrations before enabling their organization workspace."
        : "View and manage organization records, approval state and lifecycle status."}
    >
      {directoryAuthorized && <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[["Total organizations", counts.total], ["Pending review", counts.pending], ["Active", counts.active], ["Suspended", counts.suspended]].map(([label, value]) => (
          <DataPanel key={label}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p></DataPanel>
        ))}
      </div>}
      {error && <div className="mb-5"><ErrorNotice message={error} /></div>}
      {accessRequests.some((item) => item.status === "pending") && (
        <DataPanel>
          <h2 className="text-lg font-semibold">Sensitive-access approval queue</h2>
          <p className="mt-1 text-sm text-slate-500">Private evidence access requires independent approval and expires automatically after the approved duration.</p>
          <div className="mt-4 space-y-3">
            {accessRequests.filter((item) => item.status === "pending").map((item) => (
              <article key={item.id} className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-semibold">{item.resourceType === "organization_evidence" ? "Organization evidence · " + item.organizationId : item.resourceType === "platform_organization_directory" ? "Platform organization directory" : "Platform user directory"}</p>
                <p className="mt-2 text-xs text-slate-600">Purpose: {item.purpose.replaceAll("_", " ")} · Case: {item.caseReference} · Duration: {item.requestedDurationMinutes} minutes</p>
                <p className="mt-1 text-xs leading-5 text-slate-600">{item.reason}</p>
                {item.requesterUserId === user?.id
                  ? <p className="mt-3 text-xs text-amber-700">You requested this access. Another authorized security approver must decide it.</p>
                  : canApproveSensitiveAccess ? <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => void decideSensitiveAccess(item, "approve")} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white">Approve</button>
                    <button onClick={() => void decideSensitiveAccess(item, "deny")} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700">Deny</button>
                  </div> : <p className="mt-3 text-xs text-slate-500">Read-only approval queue.</p>}
              </article>
            ))}
          </div>
        </DataPanel>
      )}
      {!directoryAuthorized && !isGlobalAdministrator && (
        <DataPanel>
          <h2 className="text-lg font-semibold">Purpose-bound organization directory access</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">The platform organization directory includes private contact and registration information. Access requires a case-referenced request, independent approval and a 5–30 minute expiry window. Global Administrator status alone does not bypass this control.</p>
          {directoryAccessRequest && <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">Latest request: <strong>{directoryAccessRequest.status.replaceAll("_", " ")}</strong>{directoryAccessRequest.expiresAt ? " · Expires " + new Date(directoryAccessRequest.expiresAt).toLocaleTimeString() : ""}</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Purpose<select value={directoryPurpose} onChange={(event) => setDirectoryPurpose(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"><option value="legal_compliance">Legal compliance</option><option value="security_incident">Security incident</option><option value="fraud_investigation">Fraud investigation</option><option value="dispute_resolution">Dispute resolution</option><option value="user_support">User support</option><option value="data_subject_request">Data subject request</option></select></label>
            <label className="text-xs font-semibold text-slate-600">Access duration<select value={directoryDuration} onChange={(event) => setDirectoryDuration(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"><option value={5}>5 minutes</option><option value={15}>15 minutes</option><option value={30}>30 minutes</option></select></label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Case / ticket reference<input value={directoryCaseReference} onChange={(event) => setDirectoryCaseReference(event.target.value)} maxLength={150} placeholder="e.g. REGISTRATION-2026-001" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Reason<textarea value={directoryReason} onChange={(event) => setDirectoryReason(event.target.value)} maxLength={2000} rows={3} placeholder="Explain why access to the organization directory is necessary." className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button disabled={loading || directoryCaseReference.trim().length < 3 || directoryReason.trim().length < 5 || directoryAccessRequest?.status === "pending"} onClick={() => void requestOrganizationDirectoryAccess()} className="rounded-lg bg-violet-800 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Request directory access</button>
            <button disabled={loading || !directoryAccessRequest} onClick={() => void refreshOrganizationDirectoryAccess()} className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-50">Refresh approval</button>
            <button disabled={loading || directoryAccessRequest?.status !== "approved"} onClick={() => void load()} className="rounded-lg border border-teal-300 px-4 py-2.5 text-xs font-semibold text-teal-800 disabled:opacity-50">Load organization directory</button>
          </div>
        </DataPanel>
      )}
      {directoryAuthorized && <DataPanel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-lg font-semibold">{pendingOnly ? "Applications awaiting review" : "Registered organizations"}</h2><p className="mt-1 text-sm text-slate-500">{filtered.length} record(s)</p></div>
          <button onClick={() => void load()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Refresh</button>
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search organization, email or registration number" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
          {!pendingOnly && <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | OrganizationStatus)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="all">All statuses</option><option value="pending_review">Pending review</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="rejected">Rejected</option></select>}
        </div>
        {loading ? <p className="py-12 text-center text-sm text-slate-500">Loading organizations…</p> : filtered.length === 0 ? <div className="py-12 text-center"><p className="font-medium">No organizations found</p><p className="mt-1 text-sm text-slate-500">Try another filter or refresh the directory.</p></div> : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Organization</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Contact</th><th className="px-3 py-3">Submitted</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Actions</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((organization) => (
                  <tr key={organization.id} className="align-top">
                    <td className="px-3 py-4"><p className="font-semibold text-slate-900">{organization.displayName}</p><p className="mt-1 text-xs text-slate-500">{organization.legalName || organization.registrationNumber || organization.id}</p></td>
                    <td className="px-3 py-4 text-slate-600">{organization.category}</td>
                    <td className="px-3 py-4"><p>{organization.contactEmail}</p><p className="mt-1 text-xs text-slate-500">{organization.contactPhone || "No phone supplied"}</p></td>
                    <td className="px-3 py-4 text-slate-600">{new Date(organization.createdAt).toLocaleDateString()}</td>
                    <td className="px-3 py-4"><StatusPill status={organization.status} /></td>
                    <td className="px-3 py-4"><div className="flex flex-wrap gap-2">
                      {canReviewOrganizations && <button disabled={busyId === organization.id} onClick={() => void openEvidence(organization)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Evidence</button>}
                      {canReviewOrganizations && organization.status === "pending_review" && <><button disabled={busyId === organization.id} onClick={() => void changeStatus(organization, "active")} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Approve</button><button disabled={busyId === organization.id} onClick={() => void changeStatus(organization, "rejected")} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject</button></>}
                      {isGlobalAdministrator && organization.status === "rejected" && <button disabled={busyId === organization.id} onClick={() => void reconsiderRejected(organization)} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Reconsider &amp; approve</button>}
                      {canReviewOrganizations && organization.status === "active" && <button disabled={busyId === organization.id} onClick={() => void changeStatus(organization, "suspended")} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Suspend</button>}
                      {canReviewOrganizations && organization.status === "suspended" && <button disabled={busyId === organization.id} onClick={() => void changeStatus(organization, "active")} className="rounded-lg border border-teal-300 px-3 py-2 text-xs font-semibold text-teal-700 disabled:opacity-50">Reactivate</button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataPanel>}
      {evidenceOrganization && (
        <div role="dialog" aria-modal="true" aria-labelledby="organization-evidence-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Platform review</p>
                <h2 id="organization-evidence-title" className="mt-1 text-xl font-semibold text-slate-900">Evidence · {evidenceOrganization.displayName}</h2>
                <p className="mt-1 text-sm text-slate-500">Review submitted documents before approving the organisation.</p>
              </div>
              <button type="button" onClick={() => { setEvidenceOrganization(null); setEvidenceBundle(null); setDownloadUrls({}); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium">Close</button>
            </div>
            {evidenceError && <div className="mt-5"><ErrorNotice message={evidenceError} /></div>}
            {evidenceLoading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading evidence…</p>
            ) : evidenceBundle ? (
              <div className="mt-6 space-y-6">
                <section>
                  <h3 className="text-sm font-semibold text-slate-900">Required evidence</h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {evidenceBundle.requiredEvidenceTypes.map((type) => {
                      const item = evidenceBundle.evidence.find((entry) => entry.evidenceType === type && entry.reviewStatus === "accepted");
                      return <div key={type} className="rounded-lg border border-slate-200 p-3">
                        <p className="text-sm font-medium text-slate-800">{type.replaceAll("_", " ")}</p>
                        <p className={item ? "mt-1 text-xs font-semibold text-emerald-700" : "mt-1 text-xs font-semibold text-amber-700"}>{item ? "Accepted" : "Not yet accepted"}</p>
                      </div>;
                    })}
                  </div>
                </section>
                <section>
                  <h3 className="text-sm font-semibold text-slate-900">Submitted files</h3>
                  {evidenceBundle.evidence.length === 0 ? <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No evidence has been uploaded yet.</p> : (
                    <div className="mt-3 space-y-3">
                      {evidenceBundle.evidence.map((item) => (
                        <article key={item.id} className="rounded-xl border border-slate-200 p-4">
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="min-w-0">
                              <p className="break-all text-sm font-semibold text-slate-900">{item.originalFileName}</p>
                              <p className="mt-1 text-xs text-slate-500">{item.evidenceType.replaceAll("_", " ")} · {item.contentType} · {(item.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB</p>
                              <p className="mt-1 text-xs text-slate-600">Upload: {item.uploadStatus.replaceAll("_", " ")} · Review: {item.reviewStatus.replaceAll("_", " ")}</p>
                              {item.reviewerNotes && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Reviewer note: {item.reviewerNotes}</p>}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {downloadUrls[item.id] ? <><a href={downloadUrls[item.id]} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Open file</a><button type="button" disabled={evidenceBusyId === item.id} onClick={() => void prepareEvidenceDownload(item.id)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Refresh link</button></> : <button type="button" disabled={evidenceBusyId === item.id || item.uploadStatus !== "uploaded"} onClick={() => void prepareEvidenceDownload(item.id)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{evidenceBusyId === item.id ? "Preparing…" : "Secure download"}</button>}
                              {item.uploadStatus === "uploaded" && item.reviewStatus === "pending_review" && <>
                                <button type="button" disabled={evidenceBusyId === item.id} onClick={() => void decideEvidence(item.id, "accepted")} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Accept</button>
                                <button type="button" disabled={evidenceBusyId === item.id} onClick={() => void decideEvidence(item.id, "rejected")} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject</button>
                              </>}
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
                <p className="text-xs leading-5 text-slate-500">Approving an organisation remains blocked until every required evidence category is accepted. Evidence review does not grant asset, custody or Marketplace listing permissions.</p>
              </div>
            ) : isGlobalAdministrator ? (
              <div className="mt-6 rounded-xl border border-teal-200 bg-teal-50/40 p-5">
                <h3 className="font-semibold text-slate-900">Global Administrator evidence review</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Review the required organisation evidence here as part of the same organisation-approval decision. No second-person evidence-access approval is required. Every access and evidence decision is audited.</p>
                <button disabled={evidenceLoading} onClick={() => void loadEvidence()} className="mt-4 rounded-lg border border-teal-300 px-4 py-2.5 text-xs font-semibold text-teal-800 disabled:opacity-50">Load evidence</button>
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-violet-200 bg-violet-50/40 p-5">
                <h3 className="font-semibold text-slate-900">Purpose-bound private evidence access</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Evidence access is not granted by Global Administrator status alone. Submit a case-referenced request; a different authorized security approver must approve it. Approved access expires within the requested 5–30 minute window and every use is audited.</p>
                {accessRequest && <p className="mt-4 rounded-lg bg-white p-3 text-xs text-slate-700">Latest request: <strong>{accessRequest.status.replaceAll("_", " ")}</strong>{accessRequest.expiresAt ? " · Expires " + new Date(accessRequest.expiresAt).toLocaleTimeString() : ""}</p>}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-600">Purpose<select value={accessPurpose} onChange={(event) => setAccessPurpose(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"><option value="legal_compliance">Legal compliance</option><option value="security_incident">Security incident</option><option value="fraud_investigation">Fraud investigation</option><option value="dispute_resolution">Dispute resolution</option><option value="user_support">User support</option><option value="data_subject_request">Data subject request</option></select></label>
                  <label className="text-xs font-semibold text-slate-600">Access duration<select value={accessDuration} onChange={(event) => setAccessDuration(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"><option value={5}>5 minutes</option><option value={15}>15 minutes</option><option value={30}>30 minutes</option></select></label>
                  <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Case / ticket reference<input value={caseReference} onChange={(event) => setCaseReference(event.target.value)} maxLength={150} placeholder="e.g. COMPLIANCE-2026-001" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
                  <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Reason<textarea value={accessReason} onChange={(event) => setAccessReason(event.target.value)} maxLength={2000} rows={3} placeholder="Explain why access to this organization's evidence is necessary." className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button disabled={evidenceLoading || caseReference.trim().length < 3 || accessReason.trim().length < 5 || accessRequest?.status === "pending"} onClick={() => void requestEvidenceAccess()} className="rounded-lg bg-violet-800 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Request access</button>
                  <button disabled={evidenceLoading || !accessRequest} onClick={() => void refreshEvidenceAccess()} className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-50">Refresh approval</button>
                  <button disabled={evidenceLoading || accessRequest?.status !== "approved" || !accessRequest.expiresAt} onClick={() => void loadEvidence()} className="rounded-lg border border-teal-300 px-4 py-2.5 text-xs font-semibold text-teal-800 disabled:opacity-50">Load evidence</button>
                </div>
                <p className="mt-4 text-xs leading-5 text-slate-500">A requester cannot approve their own request. Global Administrator requests require an independent non-Global-Administrator security approver with an explicit approval grant.</p>
              </div>
            )}
          </section>
        </div>
      )}
    </PlatformAdminFrame>
  );
}
