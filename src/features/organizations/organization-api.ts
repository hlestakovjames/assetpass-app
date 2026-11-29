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
    category: string;
    city: string | null;
    county: string | null;
    status: OrganizationStatus;
  };
  membership: { id: string; status: OrganizationMembershipStatus; joinedAt: string | null };
  roles: Array<{ key: string; name: string }>;
  governancePosition?: 'founding_owner' | null;
  permissions: string[];
};

export type OrganizationProfile = {
  id: string;
  displayName: string;
  category: string;
  contactEmail: string;
  contactPhone: string | null;
  website: string | null;
  description: string | null;
  countryCode: string;
  county: string | null;
  city: string | null;
  physicalAddress: string | null;
  postalAddress: string | null;
  postalCode: string | null;
  updatedAt: string;
};

export type UpdateOrganizationProfileInput = Partial<Omit<OrganizationProfile, "id" | "updatedAt">> & {
  countryName?: string;
};

export type OrganizationPermission = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  scope: "organization";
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

export type OrganizationMembershipHistory = {
  membership: {
    id: string;
    organizationId: string;
    userId: string;
    status: OrganizationMembershipStatus;
    firstJoinedAt: string | null;
    createdAt: string;
  };
  events: Array<{
    id: string;
    eventSequence: string;
    eventType: string;
    previousStatus: OrganizationMembershipStatus | null;
    newStatus: OrganizationMembershipStatus | null;
    actorUserId: string | null;
    reason: string | null;
    metadata: Record<string, unknown> | null;
    effectiveAt: string;
    recordedAt: string;
  }>;
  roleAssignments: Array<{
    id: string;
    role: { id: string; key: string; name: string };
    assignedByUserId: string | null;
    assignedAt: string;
    revokedByUserId: string | null;
    revokedAt: string | null;
    revocationReason: string | null;
    isRevoked: boolean;
    isEffective: boolean;
  }>;
};

export type OrganizationRoleDefinition = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  isAssignable?: boolean;
  permissions: Array<{ key: string; name: string; description: string }>;
};


export type OrganizationDepartment = {
  id: string;
  organizationId: string;
  parentDepartmentId: string | null;
  code: string;
  name: string;
  description: string | null;
  status: "active" | "inactive";
};

export type OrganizationDepartmentMember = {
  membershipId: string;
  user: { id: string; fullName: string; email: string } | null;
  assignedAt: string | null;
};

export type OrganizationGovernanceSuccession = {
  id: string;
  organizationId: string;
  successionType: "routine" | "recovery" | "dispute" | "compromised_account";
  status: "pending_approval" | "pending_acceptance" | "completed" | "rejected" | "cancelled" | "pending_formal_governance";
  initiatedByUserId: string;
  outgoingOwnerUserId: string;
  proposedSuccessorUserId: string;
  approvedByUserId: string | null;
  reason: string;
  initiatedAt: string;
  approvedAt: string | null;
  acceptedAt: string | null;
  completedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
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
  organizationProfile: (organizationId: string) =>
    request<OrganizationProfile>(`/organizations/${organizationId}/profile`),
  updateOrganizationProfile: (organizationId: string, input: UpdateOrganizationProfileInput) =>
    request<OrganizationProfile>(`/organizations/${organizationId}/profile`, {
      method: "PATCH", body: JSON.stringify(input),
    }),
  members: (organizationId: string) => request<OrganizationMember[]>(`/organizations/${organizationId}/members`),
  membershipHistory: (organizationId: string, membershipId: string) =>
    request<OrganizationMembershipHistory>(`/organizations/${organizationId}/members/${membershipId}/history`),
  roles: (organizationId: string) => request<OrganizationRoleDefinition[]>(`/organizations/${organizationId}/roles`),
  invite: (organizationId: string, email: string, roleKey: string, reason: string) =>
    request<{ id: string; status: OrganizationMembershipStatus; email: string; fullName: string; role: string }>(`/organizations/${organizationId}/invitations`, {
      method: "POST", body: JSON.stringify({ email, roleKey, reason }),
    }),
  acceptInvitation: (organizationId: string, membershipId: string) =>
    request<{ membershipId: string; organizationId: string; status: OrganizationMembershipStatus }>(`/organizations/${organizationId}/members/${membershipId}/accept`, { method: "POST" }),
  changeMemberStatus: (organizationId: string, membershipId: string, status: OrganizationMembershipStatus, reason: string) =>
    request<{ membershipId: string; status: OrganizationMembershipStatus }>(`/organizations/${organizationId}/members/${membershipId}/status`, {
      method: "PATCH", body: JSON.stringify({ status, reason }),
    }),
  changeMemberRole: (organizationId: string, membershipId: string, roleKey: string, reason: string) =>
    request<{ membershipId: string; role: { key: string; name: string } }>(`/organizations/${organizationId}/members/${membershipId}/role`, {
      method: "PUT", body: JSON.stringify({ roleKey, reason }),
    }),
  permissions: (organizationId: string) =>
    request<OrganizationPermission[]>(`/organizations/${organizationId}/permissions`),
  createRole: (organizationId: string, input: { key: string; name: string; description?: string; reason: string }) =>
    request<OrganizationRoleDefinition>(`/organizations/${organizationId}/roles`, {
      method: "POST", body: JSON.stringify(input),
    }),
  replaceRolePermissions: (organizationId: string, roleId: string, permissionKeys: string[], reason: string) =>
    request<{ roleId: string; permissionKeys: string[] }>(`/organizations/${organizationId}/roles/${roleId}/permissions`, {
      method: "PUT", body: JSON.stringify({ permissionKeys, reason }),
    }),
  deactivateRole: (organizationId: string, roleId: string, reason: string) =>
    request<{ roleId: string; deactivated: boolean }>(`/organizations/${organizationId}/roles/${roleId}`, {
      method: "DELETE", body: JSON.stringify({ reason }),
    }),
  departments: (organizationId: string) =>
    request<OrganizationDepartment[]>(`/organizations/${organizationId}/departments`),
  createDepartment: (organizationId: string, input: { code: string; name: string; description?: string; parentDepartmentId?: string }) =>
    request<OrganizationDepartment>(`/organizations/${organizationId}/departments`, {
      method: "POST", body: JSON.stringify(input),
    }),
  departmentMembers: (organizationId: string, departmentId: string) =>
    request<OrganizationDepartmentMember[]>(`/organizations/${organizationId}/departments/${departmentId}/members`),
  assignMemberToDepartment: (organizationId: string, departmentId: string, membershipId: string, reason: string) =>
    request<{ id: string }>(`/organizations/${organizationId}/departments/${departmentId}/members/${membershipId}`, {
      method: "POST", body: JSON.stringify({ reason }),
    }),
  revokeMemberFromDepartment: (organizationId: string, departmentId: string, membershipId: string, reason: string) =>
    request<{ id: string; revoked: boolean }>(`/organizations/${organizationId}/departments/${departmentId}/members/${membershipId}`, {
      method: "DELETE", body: JSON.stringify({ reason }),
    }),
  myFoundingOwnerSuccession: (organizationId: string) =>
    request<OrganizationGovernanceSuccession[]>(`/organizations/${organizationId}/governance/succession/mine`),
  foundingOwnerSuccession: (organizationId: string) =>
    request<{ currentAppointment: { id: string; userId: string } | null; history: OrganizationGovernanceSuccession[] }>(
      `/organizations/${organizationId}/governance/succession`,
    ),
  initiateFoundingOwnerSuccession: (organizationId: string, successorUserId: string, reason: string) =>
    request<OrganizationGovernanceSuccession>(`/organizations/${organizationId}/governance/succession`, {
      method: "POST", body: JSON.stringify({ successorUserId, reason }),
    }),
  approveFoundingOwnerSuccession: (organizationId: string, successionId: string, reason: string) =>
    request<OrganizationGovernanceSuccession>(`/organizations/${organizationId}/governance/succession/${successionId}/approve`, {
      method: "POST", body: JSON.stringify({ reason }),
    }),
  rejectFoundingOwnerSuccession: (organizationId: string, successionId: string, reason: string) =>
    request<OrganizationGovernanceSuccession>(`/organizations/${organizationId}/governance/succession/${successionId}/reject`, {
      method: "POST", body: JSON.stringify({ reason }),
    }),
  acceptFoundingOwnerSuccession: (organizationId: string, successionId: string) =>
    request<{ successionId: string; status: string; foundingOwnerUserId: string; appointmentId: string }>(
      `/organizations/${organizationId}/governance/succession/${successionId}/accept`, { method: "POST" },
    ),
  cancelFoundingOwnerSuccession: (organizationId: string, successionId: string, reason: string) =>
    request<OrganizationGovernanceSuccession>(`/organizations/${organizationId}/governance/succession/${successionId}/cancel`, {
      method: "POST", body: JSON.stringify({ reason }),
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
