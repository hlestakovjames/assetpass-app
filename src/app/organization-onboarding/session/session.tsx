"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  closeOrganizationOnboardingSession,
  getOrganizationOnboardingSession,
  uploadOrganizationEvidence,
  type OrganizationOnboardingSessionData,
} from "@/features/authentication/auth-client";

const TOKEN_KEY = "assetpass.organizationOnboarding.token";
const EXPIRY_KEY = "assetpass.organizationOnboarding.expiresAt";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const EVIDENCE_OPTIONS = [
  { value: "representative_authority", label: "Representative authority / appointment" },
  { value: "registration_certificate", label: "Organisation registration certificate" },
  { value: "establishment_instrument", label: "Establishing law or official instrument" },
  { value: "governing_document", label: "Constitution / governing document" },
  { value: "other", label: "Other supporting evidence" },
];

function evidenceLabel(value: string) {
  return EVIDENCE_OPTIONS.find((option) => option.value === value)?.label ?? value.replaceAll("_", " ");
}

function formatFileSize(value: number) {
  return value >= 1024 * 1024
    ? `${(value / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(value / 1024))} KB`;
}

export function OrganizationOnboardingSession() {
  const [token, setToken] = useState("");
  const [data, setData] = useState<OrganizationOnboardingSessionData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [closing, setClosing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedEvidenceType, setSelectedEvidenceType] = useState("representative_authority");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      const storedToken = window.sessionStorage.getItem(TOKEN_KEY) ?? "";
      const expiresAt = window.sessionStorage.getItem(EXPIRY_KEY) ?? "";
      if (!storedToken || !expiresAt || Date.parse(expiresAt) <= Date.now()) {
        window.sessionStorage.removeItem(TOKEN_KEY);
        window.sessionStorage.removeItem(EXPIRY_KEY);
        if (active) {
          setError("This temporary onboarding session is missing or has expired. Contact AssetPass support to resume the application.");
          setBusy(false);
        }
        return;
      }
      if (active) setToken(storedToken);
      return getOrganizationOnboardingSession(storedToken)
        .then((result) => { if (active) setData(result); })
        .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Unable to load this application."); })
        .finally(() => { if (active) setBusy(false); });
    });
    return () => { active = false; };
  }, []);

  async function refreshApplication() {
    if (!token) return;
    const refreshed = await getOrganizationOnboardingSession(token);
    setData(refreshed);
  }

  async function uploadEvidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!selectedFile) {
      setError("Choose a PDF, JPEG or PNG evidence file.");
      return;
    }
    const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);
    if (!allowedTypes.has(selectedFile.type) || selectedFile.size < 1 || selectedFile.size > MAX_FILE_SIZE) {
      setError("Choose a PDF, JPEG or PNG file no larger than 10 MB.");
      return;
    }
    const extension = selectedFile.name.toLowerCase().split(".").pop() ?? "";
    const extensionMatches =
      (selectedFile.type === "application/pdf" && extension === "pdf") ||
      (selectedFile.type === "image/jpeg" && ["jpg", "jpeg"].includes(extension)) ||
      (selectedFile.type === "image/png" && extension === "png");
    if (!extensionMatches) {
      setError("The file extension must match its selected file type.");
      return;
    }

    setUploading(true);
    try {
      await uploadOrganizationEvidence(token, selectedEvidenceType, selectedFile);
      setSelectedFile(null);
      await refreshApplication();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to upload the evidence file.");
    } finally {
      setUploading(false);
    }
  }

  async function closeSession() {
    if (!token) return;
    setClosing(true);
    try {
      await closeOrganizationOnboardingSession(token);
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.sessionStorage.removeItem(EXPIRY_KEY);
      setToken("");
      setData(null);
      setError("Your restricted onboarding session has been closed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to close the session.");
    } finally {
      setClosing(false);
    }
  }

  if (busy) return <p role="status" style={{ color: "#617486" }}>Loading your application…</p>;

  const evidence = data?.evidence ?? [];
  const requiredEvidenceTypes = data?.requiredEvidenceTypes ?? [];

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {error && <p role="alert" style={{ color: "#8a3b24", background: "#fff5ef", padding: 12, borderRadius: 8 }}>{error}</p>}
      {data && (
        <>
          <div style={{ padding: 16, border: "1px solid #dce6eb", borderRadius: 10, display: "grid", gap: 8 }}>
            <p style={{ margin: 0, color: "#617486", fontSize: 12 }}>APPLICATION STATUS</p>
            <strong style={{ color: "#123047", fontSize: 18 }}>{data.status.replaceAll("_", " ")}</strong>
            <p style={{ margin: 0, color: "#617486", fontSize: 13 }}>{data.organization?.displayName ?? "Organisation details"} · {data.representative.email}</p>
          </div>

          <section style={{ padding: 16, border: "1px solid #dce6eb", borderRadius: 10, display: "grid", gap: 12 }}>
            <div>
              <h2 style={{ color: "#123047", fontSize: 17, margin: 0 }}>Organisation evidence</h2>
              <p style={{ color: "#617486", fontSize: 13, lineHeight: 1.6, margin: "6px 0 0" }}>
                Upload the documents relevant to the organisation type and registration status you selected. Files are stored privately and remain subject to Platform Administration review.
              </p>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              <strong style={{ color: "#123047", fontSize: 13 }}>Required evidence</strong>
              {requiredEvidenceTypes.map((type) => {
                const uploaded = evidence.some((item) => item.evidenceType === type && item.uploadStatus === "uploaded");
                return (
                  <div key={type} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: 10, borderRadius: 8, background: "#f4f7f9" }}>
                    <span style={{ color: "#344b5c", fontSize: 13 }}>{evidenceLabel(type)}</span>
                    <span style={{ color: uploaded ? "#08765d" : "#8a5a17", fontSize: 12, fontWeight: 700 }}>{uploaded ? "Uploaded" : "Required"}</span>
                  </div>
                );
              })}
            </div>

            {data.evidenceUploadEnabled ? (
              <form onSubmit={uploadEvidence} style={{ display: "grid", gap: 10, borderTop: "1px solid #dce6eb", paddingTop: 14 }}>
                <label style={{ display: "grid", gap: 6, color: "#344b5c", fontSize: 13, fontWeight: 700 }}>
                  Evidence category
                  <select value={selectedEvidenceType} onChange={(event) => setSelectedEvidenceType(event.target.value)} style={{ minHeight: 42, border: "1px solid #cbd7de", borderRadius: 8, padding: "8px 10px", background: "#fff", color: "#123047" }}>
                    {EVIDENCE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <label style={{ display: "grid", gap: 6, color: "#344b5c", fontSize: 13, fontWeight: 700 }}>
                  Choose evidence file
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} style={{ width: "100%", fontSize: 13 }} />
                </label>
                <p style={{ color: "#617486", fontSize: 12, margin: 0 }}>PDF, JPEG or PNG · maximum 10 MB per file · up to 20 files per application</p>
                {selectedFile && <p style={{ color: "#344b5c", fontSize: 12, margin: 0 }}>{selectedFile.name} · {formatFileSize(selectedFile.size)}</p>}
                <button type="submit" disabled={uploading || !selectedFile} style={{ minHeight: 42, border: 0, borderRadius: 8, padding: "10px 14px", background: "#0f9488", color: "#fff", fontWeight: 700, cursor: uploading || !selectedFile ? "not-allowed" : "pointer", opacity: uploading || !selectedFile ? 0.6 : 1 }}>
                  {uploading ? "Uploading and verifying…" : "Upload evidence"}
                </button>
              </form>
            ) : (
              <p style={{ color: "#8a5a17", background: "#fff8e8", padding: 12, borderRadius: 8, fontSize: 12, lineHeight: 1.5, margin: 0 }}>
                This session does not have evidence-upload permission. Use the latest onboarding session link or contact AssetPass support to resume with the correct permission.
              </p>
            )}

            {evidence.length > 0 && (
              <div style={{ display: "grid", gap: 8, borderTop: "1px solid #dce6eb", paddingTop: 14 }}>
                <strong style={{ color: "#123047", fontSize: 13 }}>Submitted files</strong>
                {evidence.map((item) => (
                  <div key={item.id} style={{ padding: 10, borderRadius: 8, background: "#f4f7f9", display: "grid", gap: 4 }}>
                    <span style={{ color: "#344b5c", fontSize: 13, fontWeight: 700 }}>{item.originalFileName}</span>
                    <span style={{ color: "#617486", fontSize: 12 }}>{evidenceLabel(item.evidenceType)} · {formatFileSize(item.fileSizeBytes)}</span>
                    <span style={{ color: item.uploadStatus === "uploaded" ? "#08765d" : "#8a5a17", fontSize: 12, fontWeight: 700 }}>
                      {item.uploadStatus.replaceAll("_", " ")} · {item.reviewStatus.replaceAll("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <p style={{ color: "#617486", fontSize: 12, lineHeight: 1.6, margin: 0 }}>
            This session expires after two hours and closes after 30 minutes without activity. Uploading evidence does not approve the organisation application; Platform Administration review remains required.
          </p>
          <button type="button" onClick={closeSession} disabled={closing} style={{ border: "1px solid #cbd7de", borderRadius: 8, padding: 12, background: "#fff", color: "#123047", fontWeight: 700, cursor: closing ? "wait" : "pointer" }}>
            {closing ? "Closing…" : "Close onboarding session"}
          </button>
        </>
      )}
      {!data && <Link href="/" style={{ color: "#0f8f84", fontWeight: 700 }}>Return to AssetPass</Link>}
    </div>
  );
}
