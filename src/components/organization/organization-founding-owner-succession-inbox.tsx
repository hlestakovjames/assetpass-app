"use client";
import { useCallback, useEffect, useState } from "react";
import { organizationApi, type OrganizationGovernanceSuccession } from "@/features/organizations/organization-api";

export function OrganizationFoundingOwnerSuccessionInbox({ organizationId }: { organizationId: string }) {
  const [requests, setRequests] = useState<OrganizationGovernanceSuccession[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const reload = useCallback(async () => setRequests(await organizationApi.myFoundingOwnerSuccession(organizationId)), [organizationId]);
  useEffect(() => {
    let active = true;
    organizationApi.myFoundingOwnerSuccession(organizationId)
      .then((items) => { if (active) setRequests(items); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Unable to load succession requests."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [organizationId]);
  async function accept(id: string) {
    setSaving(true); setError(""); setNotice("");
    try { await organizationApi.acceptFoundingOwnerSuccession(organizationId, id); await reload(); setNotice("You accepted the Founding Owner appointment."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to accept this appointment."); }
    finally { setSaving(false); }
  }
  if (loading || (!requests.length && !error && !notice)) return null;
  return <section className="mt-8 rounded-2xl border border-violet-200 bg-white p-5 shadow-sm">
    <h2 className="text-base font-semibold">Governance appointment awaiting your acceptance</h2>
    {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {requests.map((item) => <article key={item.id} className="mt-3 rounded-xl border border-slate-200 p-4">
      <p className="text-sm font-semibold">Founding Owner appointment</p>
      <p className="mt-2 text-xs leading-5 text-slate-600">{item.reason}</p>
      <p className="mt-2 text-[11px] text-slate-400">Initiated {new Date(item.initiatedAt).toLocaleString()}</p>
      <button disabled={saving} onClick={() => void accept(item.id)} className="mt-3 rounded-lg bg-violet-800 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Accept appointment</button>
    </article>)}
  </section>;
}
