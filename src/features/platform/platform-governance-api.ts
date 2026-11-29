import { apiFetch } from "@/features/authentication/auth-client";

export type GlobalAdministratorSuccessionInvitation = {
  id: string;
  successionType: "routine" | "recovery" | "dispute" | "compromised_account";
  status: "pending" | "approved" | "rejected" | "completed" | "cancelled";
  initiatedByUserId: string;
  outgoingOwnerUserId: string | null;
  proposedSuccessorUserId: string;
  reason: string;
  initiatedAt: string;
  approvedAt: string | null;
  acceptedAt: string | null;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("Content-Type", "application/json");
  const response = await apiFetch(path, { ...init, headers });
  const payload = await response.json().catch(() => null) as (T & { message?: string | string[] }) | null;
  if (!response.ok) {
    const message = payload && "message" in payload ? payload.message : "The request could not be completed.";
    throw new Error(Array.isArray(message) ? message.join(", ") : message || "The request could not be completed.");
  }
  return payload as T;
}

export const platformGovernanceApi = {
  mySuccessionInvitations: () =>
    request<GlobalAdministratorSuccessionInvitation[]>("/platform/governance/succession/invitations"),
  acceptSuccessionInvitation: (successionId: string) =>
    request<{ successionId: string; status: "completed"; currentGlobalAdministratorUserId: string }>(
      `/platform/governance/succession/${encodeURIComponent(successionId)}/accept`,
      { method: "POST" },
    ),
};
