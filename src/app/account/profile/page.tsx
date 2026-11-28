"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthGuard } from "@/features/authentication/auth-guard";
import { useAuth } from "@/features/authentication/auth-provider";
import { updateProfile, type ProfileUpdateInput } from "@/features/authentication/auth-client";
import { getRegistrationCities, getRegistrationCountries, getRegistrationRegions, type RegistrationCountry } from "@/features/authentication/registration-reference-data";

type EditableProfile = ProfileUpdateInput;

function initialProfile(user: NonNullable<ReturnType<typeof useAuth>["user"]>): EditableProfile {
  const current = user.profile;
  const parts = (user.fullName ?? "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: current?.firstName ?? parts[0] ?? "",
    middleName: current?.middleName ?? (parts.length > 2 ? parts.slice(1, -1).join(" ") : ""),
    lastName: current?.lastName ?? (parts.length > 1 ? parts[parts.length - 1] : ""),
    phoneNumber: current?.phoneNumber ?? "",
    alternativePhone: current?.alternativePhone ?? "",
    countryCode: current?.countryCode ?? "KE",
    county: current?.county ?? "",
    city: current?.city ?? "",
    physicalAddress: current?.physicalAddress ?? "",
    postalAddress: current?.postalAddress ?? "",
    occupation: current?.occupation ?? "",
    preferredContactMethod: current?.preferredContactMethod === "phone" ? "phone" : "email",
  };
}

function ProfileEditor({ user }: { user: NonNullable<ReturnType<typeof useAuth>["user"]> }) {
  const [profile, setProfile] = useState<EditableProfile>(() => initialProfile(user));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [countries, setCountries] = useState<RegistrationCountry[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [regionsLoading, setRegionsLoading] = useState(false);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [otherCounty, setOtherCounty] = useState("");
  const [otherCity, setOtherCity] = useState("");
  const countryName = countries.find((country) => country.iso2 === profile.countryCode)?.name ?? profile.countryCode;

  useEffect(() => {
    const controller = new AbortController();
    getRegistrationCountries(controller.signal)
      .then(setCountries)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setLocationError(cause instanceof Error ? cause.message : "Country data is unavailable.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setCountriesLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!countryName) return;
    const controller = new AbortController();
    setRegionsLoading(true);
    getRegistrationRegions(countryName, controller.signal)
      .then((items) => { setRegions(items); setLocationError(""); })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setLocationError(cause instanceof Error ? cause.message : "County or region data is unavailable.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setRegionsLoading(false);
      });
    return () => controller.abort();
  }, [countryName]);

  useEffect(() => {
    if (!countryName || !profile.county || !regions.includes(profile.county)) return;
    const controller = new AbortController();
    setCitiesLoading(true);
    getRegistrationCities(countryName, profile.county, controller.signal)
      .then((items) => { setCities(items); setLocationError(""); })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setLocationError(cause instanceof Error ? cause.message : "City and town data is unavailable.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setCitiesLoading(false);
      });
    return () => controller.abort();
  }, [countryName, profile.county, regions]);

  function update<K extends keyof EditableProfile>(field: K, value: EditableProfile[K]) {
    setProfile((current) => ({ ...current, [field]: value }));
    setSuccess("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await updateProfile({
        ...profile,
        countryName,
        county: profile.county?.trim() || otherCounty.trim() || null,
        city: profile.city?.trim() || otherCity.trim() || null,
        middleName: profile.middleName?.trim() || null,
        alternativePhone: profile.alternativePhone?.trim() || null,
        physicalAddress: profile.physicalAddress?.trim() || null,
        postalAddress: profile.postalAddress?.trim() || null,
        occupation: profile.occupation?.trim() || null,
      });
      setSuccess("Your profile has been updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass = "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-200";
  const labelClass = "block text-sm font-medium text-slate-700";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link href="/account" className="text-sm font-medium text-slate-600 hover:text-slate-900">
          ← Back to account
        </Link>
        <header className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Account settings</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Personal profile</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Manage the personal and contact information associated with your central AssetPass identity.
            Your email address and account security are managed separately.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="mt-7 space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          {success && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{success}</div>}

          <section>
            <h2 className="text-lg font-semibold">Personal information</h2>
            <p className="mt-1 text-sm text-slate-600">Your name is shared across AssetPass experiences.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>First name *
                <input required maxLength={100} autoComplete="given-name" className={inputClass} value={profile.firstName} onChange={(e) => update("firstName", e.target.value)} />
              </label>
              <label className={labelClass}>Middle name
                <input maxLength={100} autoComplete="additional-name" className={inputClass} value={profile.middleName ?? ""} onChange={(e) => update("middleName", e.target.value)} />
              </label>
              <label className={labelClass}>Last name *
                <input required maxLength={100} autoComplete="family-name" className={inputClass} value={profile.lastName} onChange={(e) => update("lastName", e.target.value)} />
              </label>
              <label className={labelClass}>Occupation
                <input maxLength={160} autoComplete="organization-title" className={inputClass} value={profile.occupation ?? ""} onChange={(e) => update("occupation", e.target.value)} />
              </label>
            </div>
          </section>

          <section className="border-t border-slate-200 pt-6">
            <h2 className="text-lg font-semibold">Contact information</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Primary phone number *
                <input required type="tel" maxLength={40} autoComplete="tel" placeholder="+254712345678" className={inputClass} value={profile.phoneNumber} onChange={(e) => update("phoneNumber", e.target.value)} />
              </label>
              <label className={labelClass}>Alternative phone
                <input type="tel" maxLength={40} className={inputClass} value={profile.alternativePhone ?? ""} onChange={(e) => update("alternativePhone", e.target.value)} />
              </label>
              <label className={labelClass}>Country code *
                <input required minLength={2} maxLength={2} pattern="[A-Za-z]{2}" className={inputClass} value={profile.countryCode} onChange={(e) => update("countryCode", e.target.value.toUpperCase())} />
                <span className="mt-1 block text-xs font-normal text-slate-500">Two-letter ISO country code, for example KE.</span>
              </label>
              <label className={labelClass}>Preferred contact method
                <select className={inputClass} value={profile.preferredContactMethod} onChange={(e) => update("preferredContactMethod", e.target.value as "email" | "phone")}>
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                </select>
              </label>
              <label className={labelClass + " sm:col-span-2"}>Physical address
                <textarea rows={2} maxLength={2000} className={inputClass} value={profile.physicalAddress ?? ""} onChange={(e) => update("physicalAddress", e.target.value)} />
              </label>
              <label className={labelClass + " sm:col-span-2"}>Postal address
                <input maxLength={200} className={inputClass} value={profile.postalAddress ?? ""} onChange={(e) => update("postalAddress", e.target.value)} />
              </label>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Country
                <select className={inputClass} value={profile.countryCode} disabled={countriesLoading} onChange={(event) => {
                  const next = countries.find((item) => item.iso2 === event.target.value);
                  update("countryCode", event.target.value);
                  update("county", "");
                  update("city", "");
                  setOtherCounty("");
                  setOtherCity("");
                  setRegions([]);
                  setCities([]);
                  setLocationError("");
                  if (next) update("countryName", next.name as never);
                }}>
                  {countries.length === 0 && <option value={profile.countryCode}>{profile.countryCode}</option>}
                  {countries.map((country) => <option key={country.iso2} value={country.iso2}>{country.name}</option>)}
                </select>
              </label>
              <label className={labelClass}>County / administrative region
                <select className={inputClass} value={profile.county && regions.includes(profile.county) ? profile.county : "__other__"} disabled={regionsLoading} onChange={(event) => {
                  update("county", event.target.value === "__other__" ? "" : event.target.value);
                  update("city", "");
                  setOtherCounty("");
                  setOtherCity("");
                  setCities([]);
                }}>
                  <option value="">Select a region</option>
                  {regions.map((region) => <option key={region} value={region}>{region}</option>)}
                  <option value="__other__">Other / enter manually</option>
                </select>
                {(!profile.county || !regions.includes(profile.county)) && (
                  <input maxLength={160} className={inputClass} placeholder="Enter county / region" value={otherCounty || profile.county || ""} onChange={(event) => { setOtherCounty(event.target.value); update("county", ""); update("city", ""); }} />
                )}
              </label>
              <label className={labelClass + " sm:col-span-2"}>City / town
                <select className={inputClass} value={profile.city && cities.includes(profile.city) ? profile.city : "__other__"} disabled={!profile.county || !regions.includes(profile.county) || citiesLoading} onChange={(event) => {
                  update("city", event.target.value === "__other__" ? "" : event.target.value);
                  setOtherCity("");
                }}>
                  <option value="">Select a city / town</option>
                  {cities.map((city) => <option key={city} value={city}>{city}</option>)}
                  <option value="__other__">Other / enter manually</option>
                </select>
                {(!profile.city || !cities.includes(profile.city)) && (
                  <input maxLength={160} className={inputClass} placeholder="Enter city / town" value={otherCity || profile.city || ""} onChange={(event) => { setOtherCity(event.target.value); update("city", ""); }} />
                )}
              </label>
            </div>
            {locationError && <p role="status" className="mt-2 text-xs text-amber-700">{locationError} You can enter the location manually.</p>}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <Link href="/account/security" className="text-sm font-medium text-slate-600 hover:text-slate-900">Manage account security</Link>
            <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60">
              {saving ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

function ProfilePageContent() {
  const { user } = useAuth();
  if (!user) return null;
  return <ProfileEditor key={user.id} user={user} />;
}

export default function ProfilePage() {
  return <AuthGuard><ProfilePageContent /></AuthGuard>;
}
