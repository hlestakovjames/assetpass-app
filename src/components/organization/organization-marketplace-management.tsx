"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  organizationApi,
  type MarketplaceAuthorityBasis,
  type OrganizationMarketplaceParticipation,
  type OrganizationMember,
} from "@/features/organizations/organization-api";

const AUTHORITY_LABELS: Record<MarketplaceAuthorityBasis, string> = {
  organization_owner_approval: "Organisation Owner approval",
  organization_admin_approval: "Organisation Administrator approval",
  documented_delegation: "Documented delegation",
  legal_representative_verification: "Legal representative authority record",
};

function formatDate(value: string | null) {
  if (!value) return "No expiry";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function OrganizationMarketplaceManagement({
  organizationId,
  roleKeys,
}: {
  organizationId: string;
  roleKeys: string[];
}) {
  const [data, setData] = useState<OrganizationMarketplaceParticipation | null>(null);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [authorityBasis, setAuthorityBasis] = useState<MarketplaceAuthorityBasis>(
    roleKeys.includes("organization_owner") ? "organization_owner_approval" : "organization_admin_approval",
  );
  const [authorityReference, setAuthorityReference] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const canUseOwnerApproval = roleKeys.includes("organization_owner");
  const canUseAdminApproval = roleKeys.includes("organization_admin");
  const authorityOptions = useMemo(() => {
    const options: MarketplaceAuthorityBasis[] = [];
    if (canUseOwnerApproval) options.push("organization_owner_approval");
    if (canUseAdminApproval) options.push("organization_admin_approval");
    options.push("documented_delegation", "legal_representative_verification");
    return options;
  }, [canUseOwnerApproval, canUseAdminApproval]);

  const refresh = useCallback(async () => {
    const [participation, organizationMembers] = await Promise.all([
      organizationApi.marketplaceParticipation(organizationId),
      organizationApi.members(organizationId),
    ]);
    setData(participation);
    setMembers(organizationMembers);
  }, [organizationId]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      organizationApi.marketplaceParticipation(organizationId),
      organizationApi.members(organizationId),
    ]).then(([participation, organizationMembers]) => {
      if (!mounted) return;
      setData(participation);
      setMembers(organizationMembers);
    }).catch((reason: unknown) => {
      if (mounted) setError(reason instanceof Error ? reason.message : "Unable to load Marketplace participation.");
    }).finally(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [organizationId]);

  const activeMembers = members.filter((member) =>
    member.status === "active" && member.user?.status === "active",
  );

  async function optIn() {
    if (!data || !acknowledged) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await organizationApi.optInOrganizationMarketplace(organizationId, data.consentVersion);
      setAcknowledged(false);
      await refresh();
      setNotice("Organisation Marketplace participation is now active.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to enable Marketplace participation.");
    } finally { setBusy(false); }
  }

  async function optOut() {
    const reason = window.prompt("Why is the organisation turning off Marketplace participation?");
    if (!reason?.trim()) return;
    if (!window.confirm("Turn off Marketplace participation for this organisation? All active Marketplace representative grants will also be revoked. App access and organisation membership will remain unchanged.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await organizationApi.revokeOrganizationMarketplace(organizationId, reason.trim());
      await refresh();
      setNotice("Organisation Marketplace participation was turned off and its active representation grants were revoked.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to turn off Marketplace participation.");
    } finally { setBusy(false); }
  }

  async function grantRepresentative(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedUserId) return;
    if ((authorityBasis === "documented_delegation" || authorityBasis === "legal_representative_verification") && !authorityReference.trim()) {
      setError("Provide the delegation or legal-authority reference.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      await organizationApi.grantMarketplaceRepresentative(organizationId, {
        userId: selectedUserId,
        authorityBasis,
        ...(authorityReference.trim() ? { authorityReference: authorityReference.trim() } : {}),
        ...(expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
      });
      setSelectedUserId(""); setAuthorityReference(""); setExpiresAt("");
      await refresh();
      setNotice("Marketplace representation authority was recorded.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to grant Marketplace representation.");
    } finally { setBusy(false); }
  }

  async function revokeRepresentative(grantId: string) {
    const reason = window.prompt("Reason for revoking this representative's Marketplace authority?");
    if (!reason?.trim()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await organizationApi.revokeMarketplaceRepresentative(organizationId, grantId, reason.trim());
      await refresh();
      setNotice("Marketplace representative authority was revoked.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to revoke Marketplace representation.");
    } finally { setBusy(false); }
  }

  if (loading) return <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading organisation Marketplace controls…</section>;
  if (!data) return <section className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">Marketplace controls could not be loaded. {error}</section>;

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Organisation channel access</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-950">Marketplace participation</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">This setting controls the organisation&apos;s Marketplace participation only. It does not activate or deactivate AssetPass App access, prove asset ownership, or grant asset listing or disposal authority.</p>
        </div>
        <span className={data.marketplace.active ? "rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800" : "rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"}>{data.marketplace.active ? "Marketplace active" : "Not participating"}</span>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      {!data.marketplace.active ? (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-900">Organisation participation notice · Version {data.consentVersion}</p>
          <p className="mt-2 text-sm leading-6 text-slate-700">{data.acknowledgementText}</p>
          <label className="mt-4 flex items-start gap-3 text-sm leading-6 text-slate-700">
            <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300" />
            <span>I am authorised to make this participation decision for the organisation, and I accept this notice on its behalf.</span>
          </label>
          <button type="button" onClick={() => void optIn()} disabled={busy || !acknowledged} className="mt-4 min-h-11 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">{busy ? "Saving…" : "Enable organisation Marketplace participation"}</button>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
          <p className="text-sm text-slate-700">Enabled {formatDate(data.marketplace.grantedAt)}. You can turn it off at any time; doing so revokes all active representative grants.</p>
          <button type="button" onClick={() => void optOut()} disabled={busy} className="min-h-10 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Turn off Marketplace participation</button>
        </div>
      )}

      {data.marketplace.active && (
        <div className="mt-7 border-t border-slate-200 pt-6">
          <h3 className="font-semibold text-slate-950">Authorised Marketplace representatives</h3>
          <p className="mt-1 text-sm text-slate-600">Only approved, active members can receive representation authority. Membership itself does not provide this authority.</p>
          <form onSubmit={(event) => void grantRepresentative(event)} className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Active organisation member
              <select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)} required className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                <option value="">Select a member</option>
                {activeMembers.map((member) => member.user && <option key={member.user.id} value={member.user.id}>{member.user.fullName} · {member.user.email}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">Authority basis
              <select value={authorityBasis} onChange={(event) => setAuthorityBasis(event.target.value as MarketplaceAuthorityBasis)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                {authorityOptions.map((option) => <option key={option} value={option}>{AUTHORITY_LABELS[option]}</option>)}
              </select>
            </label>
            {(authorityBasis === "documented_delegation" || authorityBasis === "legal_representative_verification") && (
              <label className="text-sm font-medium text-slate-700 md:col-span-2">Authority or evidence reference
                <input value={authorityReference} onChange={(event) => setAuthorityReference(event.target.value)} required maxLength={2000} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" placeholder="Resolution, delegation, instrument or verification reference" />
              </label>
            )}
            <label className="text-sm font-medium text-slate-700">Authority expiry (optional)
              <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" />
            </label>
            <div className="flex items-end"><button type="submit" disabled={busy || !selectedUserId || (authorityBasis === "documented_delegation" || authorityBasis === "legal_representative_verification") && !authorityReference.trim()} className="min-h-11 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Grant representative authority"}</button></div>
          </form>
          <div className="mt-4 space-y-3">
            {data.representatives.length === 0 ? <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">No Marketplace representative grants have been recorded.</p> : data.representatives.map((rep) => {
              const expired = rep.expiresAt ? new Date(rep.expiresAt).getTime() <= Date.now() : false;
              const scheduled = new Date(rep.effectiveAt).getTime() > Date.now();
              const eligible = rep.membershipStatus === "active" && rep.accountStatus === "active" && rep.approvalStatus === "approved";
              const current = !rep.revokedAt && !expired && !scheduled && eligible;
              return <article key={rep.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 p-4">
                <div>
                  <p className="font-semibold text-slate-900">{rep.fullName} <span className="font-normal text-slate-500">· {rep.email}</span></p>
                  <p className="mt-1 text-xs text-slate-600">{AUTHORITY_LABELS[rep.authorityBasis]} · Effective {formatDate(rep.effectiveAt)} · {rep.expiresAt ? `Expires ${formatDate(rep.expiresAt)}` : "No expiry"}</p>
                  {rep.authorityReference && <p className="mt-1 text-xs text-slate-500">Reference: {rep.authorityReference}</p>}
                  {rep.revocationReason && <p className="mt-1 text-xs text-rose-700">Revocation: {rep.revocationReason}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{rep.revokedAt ? "Revoked" : expired ? "Expired" : scheduled ? "Scheduled" : eligible ? "Active" : "Not currently eligible"}</span>
                  {current && <button type="button" onClick={() => void revokeRepresentative(rep.id)} disabled={busy} className="text-xs font-semibold text-rose-700 underline disabled:opacity-50">Revoke</button>}
                </div>
              </article>;
            })}
          </div>
        </div>
      )}

      <div className="mt-7 border-t border-slate-200 pt-6">
        <h3 className="font-semibold text-slate-950">Consent and participation history</h3>
        <p className="mt-1 text-sm text-slate-600">The same server-side history is available to authorised organisation managers from either AssetPass application.</p>
        <div className="mt-3 space-y-2">
          {data.consentHistory.length === 0 ? <p className="text-sm text-slate-500">No organisation Marketplace consent events have been recorded.</p> : data.consentHistory.map((entry) => (
            <article key={entry.id} className="rounded-lg bg-slate-50 p-3">
              <div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{entry.action === "opted_in" ? "Participation enabled" : "Participation disabled"} by {entry.actorName}</p><time className="text-xs text-slate-500">{formatDate(entry.recordedAt)}</time></div>
              <p className="mt-1 text-xs text-slate-600">{entry.actorEmail} · Via {entry.sourceApplication === "assetpass_app" ? "AssetPass App" : "Marketplace"} · Authorised as {entry.authorityRoleKey.replaceAll("_", " ")}{entry.consentVersion ? ` · Notice version ${entry.consentVersion}` : ""}{entry.reason ? ` · Reason: ${entry.reason}` : ""}</p>
              {entry.acknowledgementText && <p className="mt-2 border-l-2 border-teal-300 pl-3 text-xs leading-5 text-slate-600">{entry.acknowledgementText}</p>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
