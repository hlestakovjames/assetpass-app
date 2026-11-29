"use client";
import { useCallback, useEffect, useState } from "react";
import { organizationApi, type OrganizationDepartment, type OrganizationDepartmentMember, type OrganizationMember } from "@/features/organizations/organization-api";

export function OrganizationDepartmentsManagement({ organizationId, permissions }: { organizationId: string; permissions: string[] }) {
  const [departments, setDepartments] = useState<OrganizationDepartment[]>([]);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [departmentMembers, setDepartmentMembers] = useState<Record<string, OrganizationDepartmentMember[]>>({});
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canManage = permissions.includes("organization.departments.manage");
  const canAssign = permissions.includes("organization.departments.assign");

  const reload = useCallback(async () => {
    const [nextDepartments, nextMembers] = await Promise.all([
      organizationApi.departments(organizationId),
      canAssign ? organizationApi.members(organizationId) : Promise.resolve([]),
    ]);
    const rows = await Promise.all(nextDepartments.map(async (department) => {
      try { return [department.id, await organizationApi.departmentMembers(organizationId, department.id)] as const; }
      catch { return [department.id, []] as const; }
    }));
    setDepartments(nextDepartments); setMembers(nextMembers); setDepartmentMembers(Object.fromEntries(rows));
  }, [organizationId, canAssign]);

  useEffect(() => {
    let active = true;
    Promise.all([
      organizationApi.departments(organizationId),
      canAssign ? organizationApi.members(organizationId) : Promise.resolve([]),
    ])
      .then(async ([nextDepartments, nextMembers]) => {
        const rows = await Promise.all(nextDepartments.map(async (department) => {
          try { return [department.id, await organizationApi.departmentMembers(organizationId, department.id)] as const; }
          catch { return [department.id, []] as const; }
        }));
        if (active) { setDepartments(nextDepartments); setMembers(nextMembers); setDepartmentMembers(Object.fromEntries(rows)); }
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Unable to load departments."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [organizationId, canAssign]);

  async function createDepartment() {
    setSaving(true); setError(""); setNotice("");
    try { await organizationApi.createDepartment(organizationId, { code, name, description }); setCode(""); setName(""); setDescription(""); await reload(); setNotice("Department created."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create department."); }
    finally { setSaving(false); }
  }
  async function assign(departmentId: string) {
    const membershipId = selected[departmentId];
    if (!membershipId || reason.trim().length < 5) { setError("Choose a member and provide an assignment reason."); return; }
    setSaving(true); setError(""); setNotice("");
    try { await organizationApi.assignMemberToDepartment(organizationId, departmentId, membershipId, reason.trim()); setSelected((value) => ({ ...value, [departmentId]: "" })); setReason(""); await reload(); setNotice("Member assigned to department."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to assign member."); }
    finally { setSaving(false); }
  }
  async function revoke(departmentId: string, membershipId: string) {
    const why = window.prompt("Reason for revoking this department assignment:");
    if (!why || why.trim().length < 5) return;
    setSaving(true); setError(""); setNotice("");
    try { await organizationApi.revokeMemberFromDepartment(organizationId, departmentId, membershipId, why.trim()); await reload(); setNotice("Department assignment revoked."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to revoke assignment."); }
    finally { setSaving(false); }
  }
  if (!permissions.includes("organization.departments.read")) return null;
  return <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Organizational structure</p><h2 className="mt-1 text-lg font-semibold">Departments & scope</h2><p className="mt-1 text-sm leading-6 text-slate-500">Department Managers see only departments to which they are actively assigned.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{departments.length} departments</span></div>
    {error && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {loading ? <p className="mt-5 text-sm text-slate-500">Loading department scope…</p> : <>
      {canManage && <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-[0.7fr_1fr_1.3fr_auto]">
        <label className="text-xs font-semibold text-slate-600">Code<input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} maxLength={40} placeholder="FIN" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
        <label className="text-xs font-semibold text-slate-600">Department name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="Finance" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
        <label className="text-xs font-semibold text-slate-600">Description<input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} placeholder="Optional description" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" /></label>
        <button disabled={saving || code.trim().length < 2 || name.trim().length < 2} onClick={() => void createDepartment()} className="self-end rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Add department</button>
      </div>}
      <div className="mt-5 space-y-3">
        {departments.map((department) => {
          const assigned = departmentMembers[department.id] ?? [];
          const assignedIds = new Set(assigned.map((item) => item.membershipId));
          const eligible = members.filter((member) => member.status === "active" && !assignedIds.has(member.id));
          return <article key={department.id} className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{department.name}</h3><p className="mt-1 text-xs text-slate-500">{department.code}{department.description ? " · " + department.description : ""}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{assigned.length} assigned members</span></div>
            <div className="mt-3 flex flex-wrap gap-2">{assigned.map((item) => <div key={item.membershipId} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2"><span className="text-xs font-medium text-slate-700">{item.user?.fullName ?? "Member"}</span>{canAssign && <button disabled={saving} onClick={() => void revoke(department.id, item.membershipId)} className="text-[11px] font-semibold text-rose-700 hover:underline">Revoke</button>}</div>)}{assigned.length === 0 && <p className="text-xs text-slate-500">No active member assignments.</p>}</div>
            {canAssign && <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
              <select value={selected[department.id] ?? ""} onChange={(event) => setSelected((value) => ({ ...value, [department.id]: event.target.value }))} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"><option value="">Select active member</option>{eligible.map((member) => <option key={member.id} value={member.id}>{member.user?.fullName ?? member.user?.email ?? member.id}</option>)}</select>
              <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason for department assignment" className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <button disabled={saving || !selected[department.id] || reason.trim().length < 5} onClick={() => void assign(department.id)} className="rounded-lg border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-800 disabled:opacity-50">Assign member</button>
            </div>}
          </article>;
        })}
        {departments.length === 0 && <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No departments are available in your authorized scope.</p>}
      </div>
    </>}
  </section>;
}
