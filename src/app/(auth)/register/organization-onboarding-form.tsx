"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import {
  submitOrganizationOnboardingApplication,
  resendOrganizationOnboardingVerification,
  type OrganizationOnboardingInput,
} from "@/features/authentication/auth-client";
import {
  CONTACT_POSITION_OPTIONS,
  INDUSTRY_SECTOR_OPTIONS,
  LEGAL_STRUCTURE_OPTIONS,
  ORGANIZATION_RELATIONSHIP_OPTIONS,
  ORGANIZATION_TYPE_OPTIONS,
  REGISTRATION_AUTHORITY_OPTIONS,
  getRegistrationCities,
  getRegistrationCountries,
  getRegistrationRegions,
  type RegistrationCountry,
} from "@/features/authentication/registration-reference-data";
import styles from "../login/login.module.css";

type Values = Record<string, string>;

const fields: Array<{
  key: keyof OrganizationOnboardingInput;
  label: string;
  type?: string;
  required?: boolean;
  options?: string[];
  hint?: string;
}> = [
  { key: "representativeFirstName", label: "Representative first name", required: true },
  { key: "representativeLastName", label: "Representative last name", required: true },
  { key: "representativeEmail", label: "Representative email (verification link goes here)", type: "email", required: true },
  { key: "representativePosition", label: "Position / designation", required: true, options: CONTACT_POSITION_OPTIONS },
  { key: "registrationRelationship", label: "Relationship to the organisation", required: true, options: ORGANIZATION_RELATIONSHIP_OPTIONS },
  { key: "organizationDisplayName", label: "Organisation display name", required: true },
  { key: "legalName", label: "Full legal name" },
  { key: "industrySector", label: "Industry / sector", options: INDUSTRY_SECTOR_OPTIONS },
  { key: "legalStructure", label: "Legal structure", options: LEGAL_STRUCTURE_OPTIONS },
  { key: "registrationNumber", label: "Registration number" },
  { key: "registrationDate", label: "Date of registration", type: "date" },
  { key: "contactEmail", label: "Official organisation email", type: "email", required: true },
  { key: "contactPhone", label: "Official organisation phone", type: "tel", required: true },
  { key: "alternativeEmail", label: "Alternative organisation email", type: "email" },
  { key: "website", label: "Website", type: "url" },
  { key: "physicalAddress", label: "Physical operating address", required: true },
  { key: "postalAddress", label: "Postal address" },
  { key: "postalCode", label: "Postal code" },
  { key: "taxIdentifier", label: "Tax identifier" },
  { key: "description", label: "Organisation description" },
];

export function OrganizationOnboardingForm({ onBack }: { onBack: () => void }) {
  const [values, setValues] = useState<Values>({
    countryCode: "KE",
    countryName: "Kenya",
  });
  const [typeStepComplete, setTypeStepComplete] = useState(false);
  const [registrationStep, setRegistrationStep] = useState(1);
  const [countries, setCountries] = useState<RegistrationCountry[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [regionsLoading, setRegionsLoading] = useState(true);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [authority, setAuthority] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [resendingVerification, setResendingVerification] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getRegistrationCountries(controller.signal)
      .then((items) => {
        setCountries(items);
        const kenya = items.find((country) => country.iso2 === "KE");
        if (kenya) {
          setValues((previous) => ({
            ...previous,
            countryCode: previous.countryCode || kenya.iso2,
            countryName: previous.countryName || kenya.name,
          }));
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(
            cause instanceof Error
              ? cause.message
              : "Country list unavailable. You can enter an ISO country code manually.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCountriesLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!values.countryName) return;
    const controller = new AbortController();
    getRegistrationRegions(values.countryName, controller.signal)
      .then((items) => {
        setRegions(items);
        setLocationError("");
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(
            cause instanceof Error
              ? cause.message
              : "County or region data is unavailable. You can enter it manually.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRegionsLoading(false);
      });
    return () => controller.abort();
  }, [values.countryName]);

  useEffect(() => {
    if (!values.countryName || !values.county || values.county === "__other__") return;
    const controller = new AbortController();
    getRegistrationCities(values.countryName, values.county, controller.signal)
      .then((items) => {
        setCities(items);
        setLocationError("");
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(
            cause instanceof Error
              ? cause.message
              : "City and town data is unavailable. You can enter it manually.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCitiesLoading(false);
      });
    return () => controller.abort();
  }, [values.countryName, values.county]);

  function setValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function selectCountry(code: string) {
    const country = countries.find((item) => item.iso2 === code);
    setValues((previous) => ({
      ...previous,
      countryCode: code,
      countryName: country?.name ?? "",
      county: "",
      countyOther: "",
      city: "",
      cityOther: "",
      registrationAuthority: "",
      registrationAuthorityOther: "",
    }));
    setRegions([]);
    setCities([]);
    setRegionsLoading(Boolean(country));
    setCitiesLoading(false);
    setLocationError("");
  }

  function setManualCountryCode(code: string) {
    setValues((previous) => ({
      ...previous,
      countryCode: code.toUpperCase(),
      countryName: "",
      county: "",
      countyOther: "",
      city: "",
      cityOther: "",
      registrationAuthority: "",
      registrationAuthorityOther: "",
    }));
    setRegions([]);
    setCities([]);
    setRegionsLoading(false);
    setCitiesLoading(false);
    setLocationError("");
  }

  function selectRegion(region: string) {
    setValues((previous) => ({
      ...previous,
      county: region,
      countyOther: "",
      city: "",
      cityOther: "",
    }));
    setCities([]);
    setCitiesLoading(Boolean(region && region !== "__other__"));
    setLocationError("");
  }

  function resolvedValue(key: string): string {
    const value = values[key] ?? "";
    return value === "Other" || value === "__other__"
      ? (values[key + "Other"] ?? "").trim()
      : value.trim();
  }

  const authorityOptions = REGISTRATION_AUTHORITY_OPTIONS[values.countryCode ?? "KE"] ?? ["Other"];
  const isRegistered = values.registrationStatus === "registered";
  const isEstablishedByLaw = values.registrationStatus === "established_by_law";
  const requiresLegalStructure = isRegistered && ["Company", "Partnership", "Sole proprietorship", "Cooperative"].includes(values.organizationType ?? "");
  const identityFieldKeys = ["organizationDisplayName", "legalName", "industrySector", "legalStructure", "registrationNumber", "registrationDate", "contactEmail", "contactPhone", "alternativeEmail", "website", "physicalAddress", "postalAddress", "postalCode", "taxIdentifier", "description"];
  const representativeFieldKeys = ["representativeFirstName", "representativeLastName", "representativeEmail", "representativePosition", "registrationRelationship"];
  const visibleFields = fields.filter((field) => {
    if (["legalStructure", "registrationNumber", "registrationDate"].includes(String(field.key)) && !isRegistered) return false;
    return true;
  });
  const fieldsForCurrentStep = visibleFields.filter((field) => (
    registrationStep === 1
      ? identityFieldKeys.includes(String(field.key))
      : representativeFieldKeys.includes(String(field.key))
  ));
  const typeGuidance: Record<string, string> = {
    "Company": "We will ask for the business legal form and registry details when you indicate that it is registered.",
    "Non-governmental organization (NGO)": "We will ask about its non-profit form, governing body and registration details where applicable.",
    "Non-profit organization": "We will ask about its legal form and governing arrangements where applicable.",
    "Government institution": "Tell us whether it is registered or established by law. Public institutions can provide an establishing law or official reference instead of a company registration certificate.",
    "Educational institution": "We will ask for the institution subtype and any applicable education authority or recognition details.",
    "Healthcare institution": "We will ask for the facility/provider subtype and applicable regulator or licensing information.",
    "Religious institution": "We will ask about its congregation or faith body, governance and any umbrella affiliation.",
    "Cooperative": "We will ask for its cooperative form and, where registered, the registry details.",
    "Partnership": "We will ask for the partnership form and registry details when registered.",
    "Sole proprietorship": "We will ask for the applicable business registration details where registered.",
    "Community-based organization": "Formal and informal community groups can apply; the evidence path will reflect their stated status.",
    "Trust or foundation": "We will ask about its trust/foundation form and governing arrangements.",
    "Other": "Describe the organisation so Platform Administration can classify the application and determine appropriate evidence."
  };
  const manualCounty =
    values.county === "__other__" ||
    !values.countryName ||
    (!regionsLoading && regions.length === 0);
  const manualCity =
    values.city === "__other__" ||
    values.county === "__other__" ||
    !values.countryName ||
    (Boolean(values.county) && values.county !== "__other__" && !citiesLoading && cities.length === 0);
  const manualAuthority =
    values.registrationAuthority === "Other" || authorityOptions.length === 1;

  function continueToRepresentative() {
    setError("");
    if (!values.registrationStatus || (values.organizationType === "Government institution" && !["registered", "established_by_law"].includes(values.registrationStatus)) || !values.organizationDisplayName?.trim() ||
        !values.contactEmail?.trim() || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(values.contactEmail) ||
        !values.contactPhone?.trim() || !values.physicalAddress?.trim()) {
      setError("Complete the required organisation identity, status, official email, phone and physical address before continuing.");
      return;
    }
    if (!/^[A-Za-z]{2}$/.test(values.countryCode ?? "")) {
      setError("Select a country or enter a valid two-letter ISO country code.");
      return;
    }
    if (isRegistered && (!values.registrationNumber?.trim() || !resolvedValue("registrationAuthority"))) {
      setError("Registered organisations must provide their registration number and registration authority.");
      return;
    }
    if (requiresLegalStructure && !values.legalStructure) {
      setError("Select the legal structure for this registered organisation.");
      return;
    }
    if (isEstablishedByLaw && !values.establishmentReference?.trim()) {
      setError("Provide the establishing law, gazette notice, order or official reference.");
      return;
    }
    if (["Educational institution", "Healthcare institution"].includes(values.organizationType ?? "") && !values.institutionSubtype) {
      setError("Select the institution or facility subtype.");
      return;
    }
    if (values.organizationType === "Other" && !values.description?.trim()) {
      setError("Describe the organisation when selecting Other.");
      return;
    }
    setRegistrationStep(2);
  }

  function continueToReview() {
    setError("");
    if (!values.representativeFirstName?.trim() || !values.representativeLastName?.trim() ||
        !values.representativeEmail?.trim() || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(values.representativeEmail) ||
        !values.representativePosition || !values.registrationRelationship) {
      setError("Complete the required representative identity, email, position and relationship details.");
      return;
    }
    setRegistrationStep(3);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!authority || !privacy) {
      setError("Confirm your authority to submit and acknowledge the privacy notice.");
      return;
    }
    if (!values.registrationStatus) {
      setError("Select the organisation registration or establishment status.");
      return;
    }
    if (isRegistered && (!values.registrationNumber?.trim() || !resolvedValue("registrationAuthority"))) {
      setError("Registered organisations must provide their registration number and registration authority.");
      return;
    }
    if (requiresLegalStructure && !values.legalStructure) {
      setError("Select the legal structure for this registered organisation.");
      return;
    }
    if (isEstablishedByLaw && !values.establishmentReference?.trim()) {
      setError("Provide the establishing law, gazette notice, order or official reference.");
      return;
    }
    if (values.organizationType === "Other" && !values.description?.trim()) {
      setError("Describe the organisation when selecting Other.");
      return;
    }
    if (!/^[A-Za-z]{2}$/.test(values.countryCode ?? "")) {
      setError("Select a country or enter a valid two-letter ISO country code.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: OrganizationOnboardingInput = {
        representativeFirstName: values.representativeFirstName?.trim() ?? "",
        representativeLastName: values.representativeLastName?.trim() ?? "",
        representativeEmail: values.representativeEmail?.trim().toLowerCase() ?? "",
        representativePosition: values.representativePosition ?? "",
        registrationRelationship: values.registrationRelationship ?? "",
        authorityConfirmation: "yes",
        privacyNoticeAcknowledged: true,
        organizationDisplayName: values.organizationDisplayName?.trim() ?? "",
        organizationType: values.organizationType ?? "",
        registrationStatus: values.registrationStatus as OrganizationOnboardingInput["registrationStatus"],
        establishmentReference: values.establishmentReference?.trim() || undefined,
        organizationSubtype: values.institutionSubtype || undefined,
        governanceDescription: values.governanceDescription?.trim() || undefined,
        legalName: values.legalName?.trim() || undefined,
        industrySector: values.industrySector || undefined,
        legalStructure: values.legalStructure || undefined,
        registrationNumber: values.registrationNumber?.trim() || undefined,
        registrationAuthority: resolvedValue("registrationAuthority") || undefined,
        registrationDate: values.registrationDate || undefined,
        contactEmail: values.contactEmail?.trim().toLowerCase() ?? "",
        contactPhone: values.contactPhone?.trim() ?? "",
        alternativeEmail: values.alternativeEmail?.trim().toLowerCase() || undefined,
        website: values.website?.trim() || undefined,
        description: values.description?.trim() || undefined,
        countryCode: values.countryCode.toUpperCase(),
        countryName: values.countryName?.trim() || undefined,
        county: resolvedValue("county") || undefined,
        city: resolvedValue("city") || undefined,
        physicalAddress: values.physicalAddress?.trim() ?? "",
        postalAddress: values.postalAddress?.trim() || undefined,
        postalCode: values.postalCode?.trim() || undefined,
        taxIdentifier: values.taxIdentifier?.trim() || undefined,
      };
      const result = await submitOrganizationOnboardingApplication(payload);
      window.sessionStorage.setItem("assetpass.organizationOnboarding.token", result.onboardingSessionToken);
      window.sessionStorage.setItem("assetpass.organizationOnboarding.expiresAt", result.onboardingSessionExpiresAt);
      setSuccess(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit the organisation application.");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className={styles.form} role="status" aria-live="polite">
        <div style={{ padding: 14, border: "1px solid #b9e5d8", borderRadius: 8, background: "#effaf6", color: "#176b58" }}>
          <strong>Application received</strong>
          <p>{success}</p>
        </div>
        <p className={styles.formNote}>Your application remains pending until the named representative verifies <strong>{values.representativeEmail}</strong>. Verification moves the organisation application into its separate review process; it does not certify the organisation or grant representative authority. No personal account is created at this stage.</p>
        <button type="button" disabled={resendingVerification} onClick={async () => {
          setResendingVerification(true);
          setResendMessage("");
          try {
            const result = await resendOrganizationOnboardingVerification(values.representativeEmail ?? "");
            setResendMessage(result.message);
          } catch (cause) {
            setResendMessage(cause instanceof Error ? cause.message : "Unable to request another verification email.");
          } finally {
            setResendingVerification(false);
          }
        }} style={{ color: "#0f8f84", background: "transparent", border: 0, textAlign: "center", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{resendingVerification ? "Requesting…" : "Resend representative verification email"}</button>
        {resendMessage && <p className={styles.formNote} role="status">{resendMessage}</p>}
        <Link href="/organization-onboarding/session" style={{ color: "#0f8f84", textAlign: "center", fontSize: 12, fontWeight: 700 }}>Open your restricted application session</Link>
        <Link href="/" style={{ color: "#0f8f84", textAlign: "center", fontSize: 12, fontWeight: 700 }}>Return to AssetPass home</Link>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <p className={styles.formNote}>Submit an organisation application without creating a personal account. The organisation type determines which details are requested next.</p>
      {!typeStepComplete ? (
        <section aria-labelledby="organization-type-heading">
          <div className={styles.field}>
            <label id="organization-type-heading" htmlFor="organizationType">First, choose the organisation type *</label>
            <div className={styles.inputWrap}>
              <select id="organizationType" value={values.organizationType ?? ""} required disabled={submitting} onChange={(event) => setValue("organizationType", event.target.value)} style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}>
                <option value="">Select organisation type</option>
                {ORGANIZATION_TYPE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </div>
            {values.organizationType && <p className={styles.formNote}>{typeGuidance[values.organizationType]}</p>}
          </div>
          <div style={{ display: "flex", gap: 10 }}><button type="button" className={styles.submit} style={{ background: "#fff", color: "#123047", borderColor: "#d5dfe7" }} onClick={onBack}>Back</button><button type="button" className={styles.submit} disabled={!values.organizationType || submitting} onClick={() => { setTypeStepComplete(true); setRegistrationStep(1); }}>Continue to organisation details</button></div>
        </section>
      ) : (
      <>
      <div aria-label="Organisation registration progress" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10, color: "#526779", fontSize: 12 }}>
        <span><strong>{registrationStep === 1 ? "1" : "✓"}.</strong> Organisation details</span>
        <span><strong>{registrationStep > 2 ? "✓" : "2"}.</strong> Representative</span>
        <span><strong>{registrationStep === 3 ? "3" : "3"}.</strong> Review</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <p className={styles.formNote}>Organisation type: <strong>{values.organizationType}</strong></p>
        <button type="button" onClick={() => setTypeStepComplete(false)} disabled={submitting} style={{ background: "transparent", border: 0, color: "#0f8f84", fontWeight: 700, cursor: "pointer" }}>Change type</button>
      </div>
      {registrationStep === 1 && <>
      <div className={styles.field}>
        <label htmlFor="registrationStatus">Registration / establishment status *</label>
        <div className={styles.inputWrap}>
          <select id="registrationStatus" value={values.registrationStatus ?? ""} required disabled={submitting} onChange={(event) => setValue("registrationStatus", event.target.value)} style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}>
            <option value="">Select status</option>
            <option value="registered">Formally registered</option>
            <option value="established_by_law" disabled={values.organizationType !== "Government institution"}>Established by law (government/public institution)</option>
            <option value="provisional" disabled={values.organizationType === "Government institution"}>Operating provisionally</option>
            <option value="informal" disabled={values.organizationType === "Government institution"}>Informal organisation or group</option>
            <option value="emerging" disabled={values.organizationType === "Government institution"}>Emerging organisation</option>
            <option value="not_registered" disabled={values.organizationType === "Government institution"}>Not yet registered</option>
          </select>
        </div>
        <p className={styles.formNote}>{typeGuidance[values.organizationType ?? ""] ?? "Choose the status that accurately describes the organisation."}</p>
      </div>
      {isEstablishedByLaw && <div className={styles.field}>
        <label htmlFor="establishmentReference">Establishing law / official reference *</label>
        <div className={styles.inputWrap}><input id="establishmentReference" required value={values.establishmentReference ?? ""} onChange={(event) => setValue("establishmentReference", event.target.value)} maxLength={250} disabled={submitting} /></div>
      </div>}
      {values.organizationType === "Educational institution" && <div className={styles.field}>
        <label htmlFor="institutionSubtype">Institution subtype</label>
        <div className={styles.inputWrap}><select id="institutionSubtype" required value={values.institutionSubtype ?? ""} onChange={(event) => setValue("institutionSubtype", event.target.value)} disabled={submitting} style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}><option value="">Select subtype</option>{["Early childhood centre","Primary school","Secondary school","TVET institution","College","University","Other"].map(x => <option key={x} value={x}>{x}</option>)}</select></div>
      </div>}
      {values.organizationType === "Healthcare institution" && <div className={styles.field}>
        <label htmlFor="institutionSubtype">Facility / provider subtype</label>
        <div className={styles.inputWrap}><select id="institutionSubtype" required value={values.institutionSubtype ?? ""} onChange={(event) => setValue("institutionSubtype", event.target.value)} disabled={submitting} style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}><option value="">Select subtype</option>{["Hospital","Clinic","Medical centre","Laboratory","Pharmacy","Community health facility","Other"].map(x => <option key={x} value={x}>{x}</option>)}</select></div>
      </div>}
      {values.organizationType === "Religious institution" && <div className={styles.field}>
        <label htmlFor="governanceDescription">Governance / affiliation (where applicable)</label>
        <div className={styles.inputWrap}><input id="governanceDescription" value={values.governanceDescription ?? ""} onChange={(event) => setValue("governanceDescription", event.target.value)} maxLength={500} disabled={submitting} placeholder="Denomination, umbrella body or governing structure" /></div>
      </div>}
      </>}
      {registrationStep === 1 || registrationStep === 2 ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
        {fieldsForCurrentStep.map((field) => (
          <div className={styles.field} key={field.key}>
            <label htmlFor={field.key}>{field.label}{field.required ? " *" : ""}</label>
            <div className={styles.inputWrap}>
              {field.options ? (
                <select
                  id={field.key}
                  value={values[field.key] ?? ""}
                  required={field.required || (field.key === "legalStructure" && requiresLegalStructure) || (field.key === "registrationNumber" && isRegistered) || (field.key === "description" && values.organizationType === "Other")}
                  disabled={submitting}
                  onChange={(event) => setValue(field.key, event.target.value)}
                  style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}
                >
                  <option value="">Select {field.label.toLowerCase()}</option>
                  {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              ) : (
                <input
                  id={field.key}
                  type={field.type ?? "text"}
                  value={values[field.key] ?? ""}
                  required={field.required || (field.key === "legalStructure" && requiresLegalStructure) || (field.key === "description" && values.organizationType === "Other")}
                  disabled={submitting}
                  maxLength={field.key === "description" ? 10000 : 2000}
                  onChange={(event) => setValue(field.key, event.target.value)}
                />
              )}
            </div>
            {field.hint && <p className={styles.formNote}>{field.hint}</p>}
          </div>
        ))}
        {registrationStep === 1 && <>
        <div className={styles.field}>
          <label htmlFor="countryCode">Country *</label>
          <div className={styles.inputWrap}>
            {countriesLoading ? (
              <select id="countryCode" disabled value="" style={{ width: "100%", border: 0, background: "transparent", color: "#718293", minHeight: 48 }}>
                <option value="">Loading countries…</option>
              </select>
            ) : countries.length > 0 ? (
              <select id="countryCode" value={values.countryCode ?? "KE"} onChange={(event) => selectCountry(event.target.value)} disabled={submitting} style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}>
                <option value="">Select country</option>
                {countries.map((country) => <option key={country.iso2} value={country.iso2}>{country.name}</option>)}
              </select>
            ) : (
              <input id="countryCode" value={values.countryCode ?? ""} onChange={(event) => setManualCountryCode(event.target.value)} disabled={submitting} placeholder="ISO country code (e.g. KE)" minLength={2} maxLength={2} pattern="[A-Za-z]{2}" />
            )}
          </div>
          {countriesLoading && <p className={styles.formNote}>Loading country list…</p>}
          {locationError && <p className={styles.formNote} role="status">{locationError}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="county">County / region</label>
          {manualCounty ? (
            <div className={styles.inputWrap}>
              <input id="county" value={values.countyOther ?? (values.county === "__other__" ? "" : values.county ?? "")} onChange={(event) => setValues((previous) => ({ ...previous, county: "__other__", countyOther: event.target.value }))} disabled={submitting} maxLength={160} placeholder="Enter county / region" />
            </div>
          ) : (
            <div className={styles.inputWrap}>
              <select id="county" value={values.county ?? ""} onChange={(event) => selectRegion(event.target.value)} disabled={submitting || regionsLoading || !values.countryName} style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}>
                <option value="">Select county / region</option>
                {regions.map((region) => <option key={region} value={region}>{region}</option>)}
                <option value="__other__">Other / enter manually</option>
              </select>
            </div>
          )}
          {regionsLoading && <p className={styles.formNote}>Loading counties / regions…</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="city">City / town</label>
          {manualCity ? (
            <div className={styles.inputWrap}>
              <input id="city" value={values.cityOther ?? (values.city === "__other__" ? "" : values.city ?? "")} onChange={(event) => setValues((previous) => ({ ...previous, city: "__other__", cityOther: event.target.value }))} disabled={submitting} maxLength={160} placeholder="Enter city / town" />
            </div>
          ) : (
            <div className={styles.inputWrap}>
              <select id="city" value={values.city ?? ""} onChange={(event) => setValue("city", event.target.value)} disabled={submitting || citiesLoading || !values.county || values.county === "__other__"} style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}>
                <option value="">Select city / town</option>
                {cities.map((city) => <option key={city} value={city}>{city}</option>)}
                <option value="__other__">Other / enter manually</option>
              </select>
            </div>
          )}
          {citiesLoading && <p className={styles.formNote}>Loading cities / towns…</p>}
        </div>
        {isRegistered && <div className={styles.field}>
          <label htmlFor="registrationAuthority">Registration authority *</label>
          {manualAuthority ? (
            <div className={styles.inputWrap}>
              <input id="registrationAuthority" required value={values.registrationAuthorityOther ?? (values.registrationAuthority === "Other" ? "" : values.registrationAuthority ?? "")} onChange={(event) => setValues((previous) => ({ ...previous, registrationAuthority: "Other", registrationAuthorityOther: event.target.value }))} disabled={submitting} maxLength={160} placeholder="Enter registration authority" />
            </div>
          ) : (
            <div className={styles.inputWrap}>
              <select id="registrationAuthority" required value={values.registrationAuthority ?? ""} onChange={(event) => setValue("registrationAuthority", event.target.value)} disabled={submitting} style={{ width: "100%", border: 0, background: "transparent", color: "#123047", minHeight: 48 }}>
                <option value="">Select registration authority</option>
                {authorityOptions.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
              {values.registrationAuthority === "Other" && (
                <input aria-label="Enter registration authority" value={values.registrationAuthorityOther ?? ""} onChange={(event) => setValue("registrationAuthorityOther", event.target.value)} disabled={submitting} maxLength={160} placeholder="Enter registration authority" />
              )}
            </div>
          )}
        </div>}
        </>}
      </div> : null}
      {registrationStep === 3 && <section aria-labelledby="organization-review-heading">
        <h3 id="organization-review-heading">Review organisation application</h3>
        <p className={styles.formNote}>Check the information before submitting it for Platform Administration review.</p>
        <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          {[
            ["Organisation type", values.organizationType], ["Registration status", values.registrationStatus],
            ["Organisation name", values.organizationDisplayName], ["Legal structure", values.legalStructure],
            ["Registration number", values.registrationNumber], ["Registration authority", resolvedValue("registrationAuthority")],
            ["Country", values.countryName || values.countryCode], ["County / region", resolvedValue("county")], ["City / town", resolvedValue("city")],
            ["Official email", values.contactEmail], ["Official phone", values.contactPhone],
            ["Representative", [values.representativeFirstName, values.representativeLastName].filter(Boolean).join(" ")],
            ["Representative email", values.representativeEmail], ["Representative position", values.representativePosition],
            ["Relationship", values.registrationRelationship]
          ].filter((item) => Boolean(item[1])).map(([label, value]) => <div key={String(label)}><dt style={{ color: "#718293", fontSize: 11 }}>{label}</dt><dd style={{ margin: 0, color: "#123047", fontSize: 13 }}>{value}</dd></div>)}
        </dl>
      </section>}
      {typeStepComplete && registrationStep === 3 && <label style={{ display: "flex", gap: 9, alignItems: "flex-start", color: "#526779", fontSize: 12, lineHeight: 1.6 }}>
        <input type="checkbox" checked={authority} onChange={(event) => setAuthority(event.target.checked)} />
        <span>I confirm that I am authorised to submit this application on behalf of the organisation and that the information is accurate. *</span>
      </label>}
      {typeStepComplete && registrationStep === 3 && <label style={{ display: "flex", gap: 9, alignItems: "flex-start", color: "#526779", fontSize: 12, lineHeight: 1.6 }}>
        <input type="checkbox" checked={privacy} onChange={(event) => setPrivacy(event.target.checked)} />
        <span>I acknowledge the AssetPass privacy notice and consent to processing the representative and organisation details for this application. *</span>
      </label>}
      {error && <div className={styles.error} role="alert">{error}</div>}
      {typeStepComplete && <div style={{ display: "flex", gap: 10 }}>
        {registrationStep === 1 && <button type="button" className={styles.submit} style={{ background: "#fff", color: "#123047", borderColor: "#d5dfe7" }} onClick={() => setTypeStepComplete(false)} disabled={submitting}>Back to organisation type</button>}
        {registrationStep === 2 && <button type="button" className={styles.submit} style={{ background: "#fff", color: "#123047", borderColor: "#d5dfe7" }} onClick={() => setRegistrationStep(1)} disabled={submitting}>Back</button>}
        {registrationStep === 3 && <button type="button" className={styles.submit} style={{ background: "#fff", color: "#123047", borderColor: "#d5dfe7" }} onClick={() => setRegistrationStep(2)} disabled={submitting}>Back</button>}
        {registrationStep === 1 && <button type="button" className={styles.submit} onClick={continueToRepresentative} disabled={submitting}>Continue to representative</button>}
        {registrationStep === 2 && <button type="button" className={styles.submit} onClick={continueToReview} disabled={submitting}>Review application</button>}
        {registrationStep === 3 && <button type="submit" className={styles.submit} disabled={submitting} aria-busy={submitting}>{submitting ? "Submitting…" : "Submit organisation application"}</button>}
      </div>}
      </>)}
    </form>
  );
}
