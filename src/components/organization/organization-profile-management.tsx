"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  organizationApi,
  type OrganizationProfile,
  type UpdateOrganizationProfileInput,
} from "@/features/organizations/organization-api";

type Props = {
  organizationId: string;
  onSaved: () => Promise<void>;
};

const fields: Array<{
  key: keyof UpdateOrganizationProfileInput;
  label: string;
  type?: string;
  multiline?: boolean;
}> = [
  { key: "displayName", label: "Display name" },
  { key: "category", label: "Organization category" },
  { key: "contactEmail", label: "Contact email", type: "email" },
  { key: "contactPhone", label: "Contact phone", type: "tel" },
  { key: "website", label: "Website", type: "url" },
  { key: "description", label: "Description", multiline: true },
  { key: "countryCode", label: "Country code (ISO 2-letter)" },
  { key: "county", label: "County / region" },
  { key: "city", label: "City" },
  { key: "physicalAddress", label: "Physical address", multiline: true },
  { key: "postalAddress", label: "Postal address" },
  { key: "postalCode", label: "Postal code" },
];

export function OrganizationProfileManagement({ organizationId, onSaved }: Props) {
  const [profile, setProfile] = useState<OrganizationProfile | null>(null);
  const [form, setForm] = useState<UpdateOrganizationProfileInput>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    organizationApi.organizationProfile(organizationId)
      .then((value) => {
        if (!active) return;
        setProfile(value);
        setForm({
          displayName: value.displayName,
          category: value.category,
          contactEmail: value.contactEmail,
          contactPhone: value.contactPhone ?? "",
          website: value.website ?? "",
          description: value.description ?? "",
          countryCode: value.countryCode,
          county: value.county ?? "",
          city: value.city ?? "",
          physicalAddress: value.physicalAddress ?? "",
          postalAddress: value.postalAddress ?? "",
          postalCode: value.postalCode ?? "",
        });
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load organization profile.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [organizationId]);

  function updateField(key: keyof UpdateOrganizationProfileInput, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function cancelEditing() {
    if (!profile) return;
    setForm({
      displayName: profile.displayName,
      category: profile.category,
      contactEmail: profile.contactEmail,
      contactPhone: profile.contactPhone ?? "",
      website: profile.website ?? "",
      description: profile.description ?? "",
      countryCode: profile.countryCode,
      county: profile.county ?? "",
      city: profile.city ?? "",
      physicalAddress: profile.physicalAddress ?? "",
      postalAddress: profile.postalAddress ?? "",
      postalCode: profile.postalCode ?? "",
    });
    setError("");
    setNotice("");
    setEditing(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await organizationApi.updateOrganizationProfile(organizationId, form);
      setProfile(saved);
      setEditing(false);
      setNotice("Organization profile updated.");
      await onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save organization profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">Organization profile</h2>
          <p className="mt-1 text-sm text-slate-500">Maintain ordinary organization contact, description and location details.</p>
        </div>
        {!loading && profile && !editing && (
          <button type="button" onClick={() => { setEditing(true); setNotice(""); setError(""); }}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Edit profile
          </button>
        )}
      </div>

      {loading ? <p className="mt-5 text-sm text-slate-500">Loading organization profile…</p> : error && !profile ? (
        <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>
      ) : profile && (
        <>
          {!editing ? (
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                ["Contact email", profile.contactEmail],
                ["Contact phone", profile.contactPhone],
                ["Website", profile.website],
                ["Country", profile.countryCode],
                ["County / region", profile.county],
                ["City", profile.city],
                ["Physical address", profile.physicalAddress],
                ["Postal address", [profile.postalAddress, profile.postalCode].filter(Boolean).join(" ")],
                ["Description", profile.description],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">{value || "Not provided"}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <form onSubmit={submit} className="mt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map((field) => (
                  <label key={field.key} className={field.multiline ? "sm:col-span-2" : ""}>
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">{field.label}</span>
                    {field.multiline ? (
                      <textarea value={String(form[field.key] ?? "")} onChange={(event) => updateField(field.key, event.target.value)}
                        rows={field.key === "description" ? 4 : 2}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
                    ) : (
                      <input type={field.type ?? "text"} value={String(form[field.key] ?? "")}
                        onChange={(event) => updateField(field.key, event.target.value)}
                        maxLength={field.key === "displayName" ? 200 : field.key === "contactEmail" ? 320 : undefined}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
                    )}
                  </label>
                ))}
              </div>
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                Legal registration details, tax identifiers, ownership records and approval status are controlled separately and cannot be changed here.
              </p>
              {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="submit" disabled={saving} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                  {saving ? "Saving…" : "Save changes"}
                </button>
                <button type="button" disabled={saving} onClick={cancelEditing} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-60">
                  Cancel
                </button>
              </div>
            </form>
          )}
          {notice && <p role="status" className="mt-4 text-sm text-emerald-700">{notice}</p>}
          {error && !editing && <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
        </>
      )}
    </section>
  );
}
