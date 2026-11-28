"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/features/authentication/auth-guard";
import { useAuth } from "@/features/authentication/auth-provider";
import {
  activateAssetPassApp,
  type AppActivationProfile,
} from "@/features/authentication/auth-client";

function AppActivationForm() {
  const router = useRouter();
  const { user } = useAuth();
  const [profile, setProfile] = useState<AppActivationProfile>({
    firstName: "",
    middleName: null,
    lastName: "",
    phoneNumber: "",
    alternativePhone: null,
    countryCode: "KE",
    county: null,
    city: null,
    physicalAddress: null,
    postalAddress: null,
    occupation: null,
    preferredContactMethod: "email",
  });
  const [initialized, setInitialized] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const marketplaceActive = user?.applicationEntitlements?.marketplace.active === true;
  const appActive = user?.applicationEntitlements?.assetpassApp.active === true;

  useEffect(() => {
    if (!user) return;
    const existing = user.profile;
    const nameParts = user.fullName.trim().split(/\s+/).filter(Boolean);
    setProfile({
      firstName: existing?.firstName ?? nameParts[0] ?? "",
      middleName: existing?.middleName ?? (nameParts.length > 2 ? nameParts.slice(1, -1).join(" ") : null),
      lastName: existing?.lastName ?? (nameParts.length > 1 ? nameParts[nameParts.length - 1] : ""),
      phoneNumber: existing?.phoneNumber ?? "",
      alternativePhone: existing?.alternativePhone ?? null,
      countryCode: existing?.countryCode ?? "KE",
      county: existing?.county ?? null,
      city: existing?.city ?? null,
      physicalAddress: existing?.physicalAddress ?? null,
      postalAddress: existing?.postalAddress ?? null,
      occupation: existing?.occupation ?? null,
      preferredContactMethod: existing?.preferredContactMethod === "phone" ? "phone" : "email",
    });
    setInitialized(true);
  }, [user]);

  function updateRequired(field: "firstName" | "lastName" | "phoneNumber" | "countryCode", value: string) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  function updateOptional(
    field: "middleName" | "alternativePhone" | "county" | "city" | "physicalAddress" | "postalAddress" | "occupation",
    value: string,
  ) {
    setProfile((current) => ({ ...current, [field]: value.trim() ? value : null }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!termsAccepted || !privacyAcknowledged) {
      setError("Accept the App terms and acknowledge the App privacy notice before continuing.");
      return;
    }
    setSubmitting(true);
    try {
      await activateAssetPassApp(profile, termsAccepted, privacyAcknowledged);
      router.replace("/account");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to enable AssetPass App. Review your details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) return null;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link href="/account" className="text-sm font-medium text-slate-600 hover:text-slate-900">
          ← Back to account
        </Link>

        <header className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Cross-application activation</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Enable AssetPass App</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
            You are using the same central AssetPass identity. Confirm the details needed by the App and review its terms and privacy notice. Your Marketplace access remains active throughout this process.
          </p>
        </header>

        {appActive ? (
          <section className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
            <h2 className="font-semibold text-emerald-950">AssetPass App is already enabled</h2>
            <p className="mt-2 text-sm text-emerald-900">Your App entitlement is active. Individual Workspace activation and organisation access remain separate choices.</p>
            <Link href="/account" className="mt-4 inline-flex rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white">Continue to account</Link>
          </section>
        ) : !marketplaceActive ? (
          <section className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="font-semibold text-amber-950">Marketplace participation is required</h2>
            <p className="mt-2 text-sm leading-6 text-amber-900">This activation route is for an existing Marketplace participant. Sign in with the central identity that has active Marketplace access, then return here.</p>
            <Link href="/account" className="mt-4 inline-flex rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-sm font-medium text-amber-950">Return to account</Link>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <section>
              <div className="mb-4">
                <h2 className="text-lg font-semibold">Personal details</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">Existing information is prefilled where available. Confirm it or make the necessary corrections before enabling App access.</p>
              </div>
              {!initialized && <p className="text-sm text-slate-500">Loading your existing profile…</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
                  First name <span className="text-red-600">*</span>
                  <input required maxLength={100} value={profile.firstName} onChange={(event) => updateRequired("firstName", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Middle name
                  <input maxLength={100} value={profile.middleName ?? ""} onChange={(event) => updateOptional("middleName", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Last name <span className="text-red-600">*</span>
                  <input required maxLength={100} value={profile.lastName} onChange={(event) => updateRequired("lastName", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Primary phone number <span className="text-red-600">*</span>
                  <input required type="tel" maxLength={40} value={profile.phoneNumber} onChange={(event) => updateRequired("phoneNumber", event.target.value)} placeholder="+2547…" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Alternative phone
                  <input type="tel" maxLength={40} value={profile.alternativePhone ?? ""} onChange={(event) => updateOptional("alternativePhone", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Country code (ISO 2-letter) <span className="text-red-600">*</span>
                  <input required minLength={2} maxLength={2} pattern="[A-Za-z]{2}" value={profile.countryCode} onChange={(event) => updateRequired("countryCode", event.target.value.toUpperCase())} placeholder="KE" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal uppercase outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  County / region
                  <input maxLength={160} value={profile.county ?? ""} onChange={(event) => updateOptional("county", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  City / town
                  <input maxLength={160} value={profile.city ?? ""} onChange={(event) => updateOptional("city", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                  Physical address
                  <textarea maxLength={2000} rows={2} value={profile.physicalAddress ?? ""} onChange={(event) => updateOptional("physicalAddress", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                  Postal address
                  <input maxLength={200} value={profile.postalAddress ?? ""} onChange={(event) => updateOptional("postalAddress", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Occupation
                  <input maxLength={160} value={profile.occupation ?? ""} onChange={(event) => updateOptional("occupation", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Preferred contact method
                  <select value={profile.preferredContactMethod} onChange={(event) => setProfile((current) => ({ ...current, preferredContactMethod: event.target.value === "phone" ? "phone" : "email" }))} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-slate-500">
                    <option value="email">Email</option>
                    <option value="phone">Phone</option>
                  </select>
                </label>
              </div>
            </section>

            <section className="border-t border-slate-200 pt-5">
              <h2 className="text-lg font-semibold">App terms and privacy</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">These acknowledgements are recorded specifically for AssetPass App. They do not change your Marketplace participation consent.</p>
              <div className="mt-4 space-y-3">
                <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                  <input type="checkbox" required checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300" />
                  <span>I have read and accept the current AssetPass App Terms of Service.</span>
                </label>
                <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                  <input type="checkbox" required checked={privacyAcknowledged} onChange={(event) => setPrivacyAcknowledged(event.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300" />
                  <span>I acknowledge the current AssetPass App Privacy Notice.</span>
                </label>
              </div>
            </section>

            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
              <Link href="/account" className="text-sm font-medium text-slate-600 hover:text-slate-900">Cancel and keep Marketplace access</Link>
              <button type="submit" disabled={!initialized || submitting || !termsAccepted || !privacyAcknowledged} className="rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? "Enabling App…" : "Confirm details and enable App"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ActivateAppPage() {
  return (
    <AuthGuard returnTo="/account/activate-app">
      <AppActivationForm />
    </AuthGuard>
  );
}
