"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/features/authentication/auth-provider";
import { DataPanel, ErrorNotice } from "./platform-admin-frame";
import { platformApi, type PlatformPermission, type PlatformRoleCandidate } from "@/features/platform/platform-api";

type Appointment = {
  id: string; assignedAt: string; reason: string;
  user: Pick<PlatformRoleCandidate, "id" | "fullName" | "status"> | null;
  permissionKeys: string[];
};

export function MarketplaceAdministratorManagement() {
  const { user } = useAuth();
  const isGlobalAdministrator = user?.platformRoles.includes("Global Administrator") ?? false;
  const [candidates, setCandidates] = useState<PlatformRoleCandidate[]>([]);
  const [permissions, setPermissions] = useState<PlatformPermission[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [userId, setUserId] = useState("");
  const [assignKeys, setAssignKeys] = useState<string[]>(["marketplace.overview.view"]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [revokeReason, setRevokeReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [directoryAccessBlocked, setDirectoryAccessBlocked] = useState(false);

  const selected = useMemo(() => appointments.find((item) => item.id === selectedId) ?? null, [appointments, selectedId]);
  const marketplacePermissions = permissions.filter((permission) => permission.scope === "marketplace");

  async function reload() {
    const [nextCandidates, nextPermissions, nextAppointments] = await Promise.all([
      platformApi.marketplaceAdministratorCandidates(),
      platformApi.marketplaceAdministratorPermissions(),
      platformApi.marketplaceAdministrators(),
    ]);
    setCandidates(nextCandidates);
    setPermissions(nextPermissions);
    setAppointments(nextAppointments);
    setUserId((current) => nextCandidates.some((item) => item.id === current) ? current : nextCandidates[0]?.id ?? "");
    const nextSelectedId = nextAppointments.some((item) => item.id === selectedId) ? selectedId : nextAppointments[0]?.id ?? "";
    setSelectedId(nextSelectedId);
    setSelectedKeys(nextAppointments.find((item) => item.id === nextSelectedId)?.permissionKeys ?? []);
    return nextAppointments;
  }

  useEffect(() => {
    if (!isGlobalAdministrator) return;
    let active = true;
    Promise.all([
      platformApi.marketplaceAdministratorCandidates(),
      platformApi.marketplaceAdministratorPermissions(),
      platformApi.marketplaceAdministrators(),
    ]).then(([nextCandidates, nextPermissions, nextAppointments]) => {
      if (!active) return;
      setCandidates(nextCandidates); setPermissions(nextPermissions); setAppointments(nextAppointments);
      setUserId(nextCandidates[0]?.id ?? ""); setSelectedId(nextAppointments[0]?.id ?? "");
      setSelectedKeys(nextAppointments[0]?.permissionKeys ?? []);
    }).catch((cause: unknown) => {
      if (active) {
        const message = cause instanceof Error ? cause.message : "Unable to load Marketplace Administrator controls.";
        setError(message);
        setDirectoryAccessBlocked(/grant|sensitive access/i.test(message));
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);


  function toggle(current: string[], setter: (next: string[]) => void, key: string, checked: boolean) {
    setter(checked ? [...new Set([...current, key])] : current.filter((item) => item !== key));
  }

  async function appoint() {
    if (!userId || !assignKeys.length || !reason.trim()) {
      setError("Select an eligible account, at least one Marketplace permission and an appointment reason."); return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      const created = await platformApi.assignMarketplaceAdministrator(userId, assignKeys, reason.trim());
      await reload(); setSelectedId(created.id); setSelectedKeys(created.permissionKeys); setReason(""); setNotice("Marketplace Administrator appointed and audited.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to appoint Marketplace Administrator."); }
    finally { setSaving(false); }
  }

  async function savePermissions() {
    if (!selected || !selectedKeys.length || !changeReason.trim()) {
      setError("Select at least one permission and provide a reason for the change."); return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      await platformApi.replaceMarketplaceAdministratorPermissions(selected.id, selectedKeys, changeReason.trim());
      await reload(); setChangeReason(""); setNotice("Marketplace permissions updated and audited.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update Marketplace permissions."); }
    finally { setSaving(false); }
  }

  async function revoke() {
    if (!selected || !revokeReason.trim()) { setError("Provide a revocation reason."); return; }
    if (!window.confirm(`Revoke Marketplace Administrator access for ${selected.user?.fullName ?? "this account"}?`)) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await platformApi.revokeMarketplaceAdministrator(selected.id, revokeReason.trim());
      await reload(); setRevokeReason(""); setNotice("Marketplace Administrator appointment revoked.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to revoke appointment."); }
    finally { setSaving(false); }
  }

  if (!isGlobalAdministrator) return null;

  const permissionList = (keys: string[], setter: (next: string[]) => void) => (
    <div className="mt-2 max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
      {marketplacePermissions.map((permission) => (
        <label key={permission.key} className="flex cursor-pointer items-start gap-3 p-3 hover:bg-slate-50">
          <input type="checkbox" checked={keys.includes(permission.key)} disabled={saving} onChange={(event) => toggle(keys, setter, permission.key, event.target.checked)} className="mt-1 h-4 w-4 accent-teal-700" />
          <span><span className="block text-sm font-semibold">{permission.name}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{permission.description}</span><code className="mt-1 block text-[11px] text-slate-400">{permission.key}</code></span>
        </label>
      ))}
    </div>
  );

  return (
    <section className="mt-8 space-y-5" aria-labelledby="marketplace-admin-heading">
      <div>
        <h2 id="marketplace-admin-heading" className="text-xl font-semibold text-slate-950">Marketplace Administrator appointments</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Manage Marketplace-only appointments separately from Platform Roles. Administrators receive only the Marketplace permissions explicitly granted here; this does not grant App administration or platform-governance authority.</p>
      </div>
      {error && <><ErrorNotice message={error} />{directoryAccessBlocked && <p className="text-sm text-slate-600">Candidate and appointment identities require an approved platform user-directory access grant. <Link href="/platform/users" className="font-semibold text-teal-700 underline">Open Global User Management to request access</Link>.</p>}</>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      <div className="grid gap-5 xl:grid-cols-2">
        <DataPanel>
          <h3 className="text-lg font-semibold">Appoint a Marketplace Administrator</h3>
          <p className="mt-1 text-sm text-slate-500">Eligible accounts must be active, email-verified and not already appointed.</p>
          <label className="mt-4 block"><span className="text-xs font-medium text-slate-600">Eligible account</span>
            <select value={userId} onChange={(event) => setUserId(event.target.value)} disabled={saving || loading || !candidates.length} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Select an account</option>{candidates.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}
            </select>
          </label>
          <div className="mt-4"><p className="text-xs font-medium text-slate-600">Granted Marketplace permissions</p>{permissionList(assignKeys, setAssignKeys)}</div>
          <label className="mt-4 block"><span className="text-xs font-medium text-slate-600">Reason for appointment</span>
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Describe the Marketplace responsibilities being delegated…" />
          </label>
          <button type="button" onClick={() => void appoint()} disabled={saving || loading || !userId || !assignKeys.length || !reason.trim()} className="mt-4 min-h-11 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Please wait…" : "Appoint Marketplace Administrator"}</button>
          {!loading && !candidates.length && <p className="mt-3 text-xs text-slate-500">No eligible accounts are currently available.</p>}
        </DataPanel>
        <div className="space-y-5">
          <DataPanel>
            <div className="flex items-center justify-between gap-3"><div><h3 className="text-lg font-semibold">Active Marketplace Administrators</h3><p className="mt-1 text-sm text-slate-500">Each appointment and permission change is audited.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{appointments.length} active</span></div>
            {loading ? <p className="py-6 text-sm text-slate-500">Loading appointments…</p> : appointments.length ? <div className="mt-4 space-y-2">{appointments.map((item) => <button type="button" key={item.id} onClick={() => { setSelectedId(item.id); setSelectedKeys(item.permissionKeys); setChangeReason(""); setRevokeReason(""); }} className={`w-full rounded-xl border p-3 text-left ${selectedId === item.id ? "border-teal-500 bg-teal-50/40" : "border-slate-200 hover:border-slate-300"}`}><span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{item.user?.fullName ?? "Account unavailable"}</span><span className="text-xs text-slate-500">{item.permissionKeys.length} permissions</span></span><span className="mt-1 block text-xs text-slate-500">Appointed {new Date(item.assignedAt).toLocaleDateString()}</span><span className="mt-1 block text-xs text-slate-400">Reason: {item.reason}</span></button>)}</div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No Marketplace Administrator appointments have been made.</p>}
          </DataPanel>
          <DataPanel>
            {!selected ? <p className="py-6 text-sm text-slate-500">Select an appointment to manage its permissions.</p> : <>
              <h3 className="text-lg font-semibold">Manage Marketplace permissions</h3><p className="mt-1 text-sm text-slate-500">{selected.user?.fullName ?? "Selected account"} · Marketplace-only appointment</p>
              {permissionList(selectedKeys, setSelectedKeys)}
              <label className="mt-4 block"><span className="text-xs font-medium text-slate-600">Reason for permission change</span><textarea value={changeReason} onChange={(event) => setChangeReason(event.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
              <button type="button" onClick={() => void savePermissions()} disabled={saving || !selectedKeys.length || !changeReason.trim()} className="mt-3 min-h-10 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save Marketplace permissions</button>
              <div className="mt-5 border-t border-slate-200 pt-4"><label className="block"><span className="text-xs font-medium text-slate-600">Reason for revocation</span><textarea value={revokeReason} onChange={(event) => setRevokeReason(event.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label><button type="button" onClick={() => void revoke()} disabled={saving || !revokeReason.trim()} className="mt-3 min-h-10 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Revoke Marketplace Administrator</button></div>
            </>}
          </DataPanel>
        </div>
      </div>
    </section>
  );
}
