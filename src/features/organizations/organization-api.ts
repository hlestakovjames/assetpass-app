import { apiFetch } from "@/features/authentication/auth-client";

export type OrganizationMembershipStatus = "pending" | "active" | "suspended" | "rejected" | "removed";
export type OrganizationStatus = "pending_review" | "active" | "suspended" | "rejected";

export type OrganizationContext = {
  membership_id: string;
  membership_status: OrganizationMembershipStatus;
  membership_created_at: string;
  id: string;
  display_name: string;
  category: string;
  status: OrganizationStatus;
};

export type OrganizationWorkspace = {
  organization: {
    id: string;
    displayName: string;
    legalName: string | null;
    category: string;
    registrationNumber: string | null;
    contactEmail: string;
    contactPhone: string | null;
    city: string | null;
    county: string | null;
    status: OrganizationStatus;
  };
  membership: { id: string; status: OrganizationMembershipStatus; joinedAt: string | null };
  roles: Array<{ key: string; name: string }>;
  governancePosition?: 'founding_owner' | null;
  permissions: string[];
};

export type OrganizationMember = {
  id: string;
  status: OrganizationMembershipStatus;
  joinedAt: string | null;
  createdAt: string;
  user: { id: string; fullName: string; email: string; status: "active" | "inactive" | "suspended" } | null;
  governancePosition?: 'founding_owner' | null;
  roles: Array<{ key: string; name: string }>;
};

export type OrganizationRoleDefinition = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: Array<{ key: string; name: string; description: string }>;
};

export type MarketplaceAuthorityBasis =
  | "organization_owner_approval"
  | "organization_admin_approval"
  | "documented_delegation"
  | "legal_representative_verification";

export type OrganizationMarketplaceParticipation = {
  organizationId: string;
  marketplace: { active: boolean; grantedAt: string | null; revokedAt: string | null; revocationReason: string | null };
  entitlementHistory: Array<{ id: string; granted_at: string; revoked_at: string | null; revoked_by_user_id: string | null; revocation_reason: string | null }>;
  representatives: Array<{
    id: string; userId: string; fullName: string; email: string;
    authorityBasis: MarketplaceAuthorityBasis; authorityReference: string | null;
    effectiveAt: string; expiresAt: string | null; revokedAt: string | null;
    revocationReason: string | null; grantedByName: string | null;
    membershipStatus: OrganizationMembershipStatus; accountStatus: string; approvalStatus: string;
    expired: boolean; scheduled: boolean; currentlyEffective: boolean;
  }>;
  consentHistory: Array<{
    id: string; action: "opted_in" | "opted_out"; sourceApplication: "assetpass_app" | "marketplace";
    authorityRoleKey: string; authorityMembershipId: string; consentVersion: string | null;
    acknowledgementAccepted: boolean; acknowledgementText: string | null;
    reason: string | null; recordedAt: string; actorName: string; actorEmail: string;
  }>;
  consentVersion: string;
  acknowledgementText: string;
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

export const organizationApi = {
  mine: () => request<OrganizationContext[]>("/organizations/mine"),
  workspace: (organizationId: string) => request<OrganizationWorkspace>(`/organizations/${organizationId}`),
  members: (organizationId: string) => request<OrganizationMember[]>(`/organizations/${organizationId}/members`),
  roles: (organizationId: string) => request<OrganizationRoleDefinition[]>(`/organizations/${organizationId}/roles`),
  invite: (organizationId: string, email: string, roleKey: string) =>
    request<{ id: string; status: OrganizationMembershipStatus; email: string; fullName: string; role: string }>(`/organizations/${organizationId}/invitations`, {
      method: "POST", body: JSON.stringify({ email, roleKey }),
    }),
  acceptInvitation: (organizationId: string, membershipId: string) =>
    request<{ membershipId: string; organizationId: string; status: OrganizationMembershipStatus }>(`/organizations/${organizationId}/members/${membershipId}/accept`, { method: "POST" }),
  changeMemberStatus: (organizationId: string, membershipId: string, status: OrganizationMembershipStatus) =>
    request<{ membershipId: string; status: OrganizationMembershipStatus }>(`/organizations/${organizationId}/members/${membershipId}/status`, {
      method: "PATCH", body: JSON.stringify({ status }),
    }),
  changeMemberRole: (organizationId: string, membershipId: string, roleKey: string) =>
    request<{ membershipId: string; role: { key: string; name: string } }>(`/organizations/${organizationId}/members/${membershipId}/role`, {
      method: "PUT", body: JSON.stringify({ roleKey }),
    }),
  marketplaceParticipation: (organizationId: string) =>
    request<OrganizationMarketplaceParticipation>(`/organizations/${organizationId}/marketplace/participation`),
  optInOrganizationMarketplace: (organizationId: string, consentVersion: string) =>
    request<{ active: boolean; grantedAt: string }>(`/organizations/${organizationId}/application-entitlements/marketplace/opt-in`, {
      method: "POST", body: JSON.stringify({ acknowledgementAccepted: true, consentVersion }),
    }),
  revokeOrganizationMarketplace: (organizationId: string, reason: string) =>
    request<{ active: boolean; revoked: boolean }>(`/organizations/${organizationId}/application-entitlements/marketplace/revoke`, {
      method: "POST", body: JSON.stringify({ reason }),
    }),
  grantMarketplaceRepresentative: (organizationId: string, input: {
    userId: string; authorityBasis: MarketplaceAuthorityBasis; authorityReference?: string;
    effectiveAt?: string; expiresAt?: string;
  }) =>
    request<{ id: string; organizationId: string; userId: string; effectiveAt: string; expiresAt: string | null }>(
      `/organizations/${organizationId}/marketplace/representatives`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  revokeMarketplaceRepresentative: (organizationId: string, grantId: string, reason: string) =>
    request<{ id: string; revoked: boolean }>(
      `/organizations/${organizationId}/marketplace/representatives/${grantId}/revoke`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
};
