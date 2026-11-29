"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/authentication/auth-provider";
import { organizationApi, type OrganizationGovernanceSuccession, type OrganizationMember } from "@/features/organizations/organization-api";

export function OrganizationGovernanceSuccessionManagement({ organizationId, governancePosition, roleKeys }: { organizationId: string; governancePosition?: "founding_owner" | null; roleKeys: string[] }) {
  const { user } = useAuth();
  const [history, setHistory] = useState<OrganizationGovernanceSuccession[]>([]);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [currentOwnerId, setCurrentOwnerId] = useState<string | null>(null);
  const [successorId, setSuccessorId] = useState("");
  const [reason, setReason] = useState("");
  const [reviewReason, setReviewReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canReview = roleKeys.includes("asset_manager");
  const canInitiate = governancePosition === "founding_owner" && currentOwnerId === user?.id;

  const reload = useCallback(async () => {
    const [succession, nextMembers] = await Promise.all([organizationApi.foundingOwnerSuccession(organizationId), organizationApi.members(organizationId)]);
    setHistory(succession.history); setCurrentOwnerId(succession.currentAppointment?.userId ?? null); setMembers(nextMembers);
  }, [organizationId]);

  useEffect(() => {
    let active = true;
    Promise.all([organizationApi.foundingOwnerSuccession(organizationId), organizationApi.members(organizationId)])
      .then(([succession, nextMembers]) => {
        if (active) { setHistory(succession.history); setCurrentOwnerId(succession.currentAppointment?.userId ?? null); setMembers(nextMembers); }
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Unable to load governance succession."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [organizationId]);

  async function run(action: () => Promise<unknown>, message: string) {
    setSaving(true); setError(""); setNotice("");
    try { await action(); await reload(); setReason(""); setReviewReason(""); setNotice(message); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The governance action could not be completed."); }
    finally { setSaving(false); }
  }

  const candidates = members.filter((member) => member.status === "active" && member.user?.id !== user?.id);
  const pending = history.filter((item) => ["pending_approval", "pending_acceptance", "pending_formal_governance"].includes(item.status));
  return <section className="mt-8 rounded-2xl border border-violet-200 bg-white p-6 shadow-sm">
    <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-700">Protected governance</p><h2 className="mt-1 text-lg font-semibold">Founding Owner succession</h2><p className="mt-1 text-sm leading-6 text-slate-500">Routine succession requires current-holder initiation, independent Asset Manager approval and explicit acceptance by the successor.</p></div>
    {error && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {loading ? <p className="mt-5 text-sm text-slate-500">Loading governance history…</p> : <>
      <div className="mt-4 rounded-xl bg-violet-50 p-4 text-xs text-violet-900">Current Founding Owner: <strong>{members.find((member) => member.user?.id === currentOwnerId)?.user?.fullName ?? (currentOwnerId ? "Current appointment recorded" : "No current appointment")}</strong></div>
      {canInitiate && <div className="mt-4 grid gap-3 rounded-xl border border-violet-100 p-4">
        <h3 className="text-sm font-semibold">Initiate routine succession</h3>
        <label className="text-xs font-semibold text-slate-600">Proposed successor<select value={successorId} onChange={(event) => setSuccessorId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal"><option value="">Select an active organization member</option>{candidates.map((member) => <option key={member.id} value={member.user?.id ?? ""}>{member.user?.fullName ?? member.user?.email}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-600">Reason<textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} maxLength={2000} placeholder="Document the reason for the proposed transition." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" /></label>
        <button disabled={saving || !successorId || reason.trim().length < 5} onClick={() => void run(() => organizationApi.initiateFoundingOwnerSuccession(organizationId, successorId, reason.trim()), "Succession request submitted for independent Asset Manager review.")} className="rounded-lg bg-violet-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Submit succession request</button>
      </div>}
      {pending.length > 0 && <div className="mt-5 space-y-3">{pending.map((item) => {
        const isOutgoing = item.outgoingOwnerUserId === user?.id;
        const isSuccessor = item.proposedSuccessorUserId === user?.id;
        const canDecide = canReview && item.status === "pending_approval" && !isOutgoing && !isSuccessor;
        return <article key={item.id} className="rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">Routine Founding Owner succession</p><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{item.status.replaceAll("_", " ")}</span></div>
          <p className="mt-2 text-xs leading-5 text-slate-600">{item.reason}</p>
          <p className="mt-2 text-[11px] text-slate-400">Outgoing: {members.find((member) => member.user?.id === item.outgoingOwnerUserId)?.user?.fullName ?? item.outgoingOwnerUserId} · Successor: {members.find((member) => member.user?.id === item.proposedSuccessorUserId)?.user?.fullName ?? item.proposedSuccessorUserId}</p>
          {canDecide && <div className="mt-3 space-y-2"><input value={reviewReason} onChange={(event) => setReviewReason(event.target.value)} placeholder="Independent review reason" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" /><div className="flex flex-wrap gap-2"><button disabled={saving || reviewReason.trim().length < 5} onClick={() => void run(() => organizationApi.approveFoundingOwnerSuccession(organizationId, item.id, reviewReason.trim()), "Succession approved. The proposed successor must now accept.")} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Approve</button><button disabled={saving || reviewReason.trim().length < 5} onClick={() => void run(() => organizationApi.rejectFoundingOwnerSuccession(organizationId, item.id, reviewReason.trim()), "Succession request rejected.")} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject</button></div></div>}
          {isSuccessor && item.status === "pending_acceptance" && <button disabled={saving} onClick={() => void run(() => organizationApi.acceptFoundingOwnerSuccession(organizationId, item.id), "You accepted the Founding Owner appointment.")} className="mt-3 rounded-lg bg-violet-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Accept Founding Owner appointment</button>}
          {isOutgoing && ["pending_approval", "pending_acceptance"].includes(item.status) && <button disabled={saving} onClick={() => { const why = window.prompt("Reason for cancelling this succession request:"); if (why && why.trim().length >= 5) void run(() => organizationApi.cancelFoundingOwnerSuccession(organizationId, item.id, why.trim()), "Succession request cancelled."); }} className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Cancel request</button>}
        </article>;
      })}</div>}
      {pending.length === 0 && <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">There are no pending succession requests.</p>}
      <p className="mt-4 text-xs leading-5 text-slate-400">Recovery, disputes and compromised-account cases require formal organizational governance approval and are not handled by this routine transfer workflow.</p>
    </>}
  </section>;
}
