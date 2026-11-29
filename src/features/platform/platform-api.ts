import { apiFetch } from "@/features/authentication/auth-client";

export type OrganizationStatus = "pending_review" | "active" | "suspended" | "rejected";
export type PlatformOrganization = {
  id: string;
  displayName: string;
  legalName: string | null;
  category: string;
  registrationNumber: string | null;
  contactEmail: string;
  contactPhone: string | null;
  countryCode: string;
  county: string | null;
  city: string | null;
  status: OrganizationStatus;
  createdAt: string;
  reviewedAt: string | null;
  decisionNote: string | null;
};

export type UserApprovalStatus = "pending_review" | "approved" | "rejected";

export type PlatformUser = {
  id: string;
  fullName: string;
  email: string;
  status: "active" | "inactive" | "suspended";
  approvalStatus: UserApprovalStatus;
  approvalReviewedAt: string | null;
  approvalNote: string | null;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  deactivatedAt: string | null;
  platformRoles: string[];
};

export type PlatformOrganizationEvidence = {
  id: string;
  evidenceType: string;
  originalFileName: string;
  contentType: string;
  fileSizeBytes: number;
  uploadStatus: string;
  reviewStatus: string;
  uploadedAt: string | null;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
  reviewerNotes: string | null;
};

export type PlatformOrganizationEvidenceBundle = {
  applicationId: string | null;
  requiredEvidenceTypes: string[];
  evidence: PlatformOrganizationEvidence[];
};
export type PlatformSensitiveAccessGrant = {
  id: string;
  requesterUserId: string;
  approverUserId: string | null;
  resourceType: "organization_evidence" | "platform_user_directory" | "platform_organization_directory";
  resourceId: string;
  organizationId: string | null;
  purpose: string;
  caseReference: string;
  reason: string;
  status: "pending" | "approved" | "denied" | "revoked";
  requestedDurationMinutes: number;
  requestedAt: string;
  approvedAt: string | null;
  expiresAt: string | null;
  deniedAt: string | null;
  denialReason: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
};

export type PlatformRoleCandidate = {
  id: string;
  fullName: string;
  status: "active" | "inactive" | "suspended";
  approvalStatus: UserApprovalStatus;
};

export type PlatformRoleDefinition = {
  role: string;
  level: number;
  description: string;
};

export type PlatformRoleAssignment = {
  id: string;
  role: string;
  assignedAt: string;
  reason: string | null;
  user: Pick<PlatformRoleCandidate, "id" | "fullName" | "status"> | null;
  permissionKeys: string[];
};

export type PlatformPermission = {
  id: string;
  key: string;
  name: string;
  description: string;
  scope: "platform" | "organization" | "personal";
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("Content-Type", "application/json");
  const response = await apiFetch(path, { ...init, headers });
  const payload = await response.json().catch(() => null) as (T & { message?: string | string[] }) | null;
  if (!response.ok) {
    const message = payload && "message" in payload
      ? payload.message
      : "The request could not be completed.";
    throw new Error(Array.isArray(message) ? message.join(", ") : message || "The request could not be completed.");
  }
  return payload as T;
}

export const platformApi = {
  organizations: () => request<PlatformOrganization[]>("/platform/organizations"),
  requestSensitiveAccess: (input: {
    resourceType: "organization_evidence" | "platform_user_directory" | "platform_organization_directory"; resourceId: string; organizationId: string | null;
    purpose: string; caseReference: string; reason: string; durationMinutes: number;
  }) => request<PlatformSensitiveAccessGrant>("/platform/sensitive-access/requests", {
    method: "POST", body: JSON.stringify(input),
  }),
  mySensitiveAccessRequests: () => request<PlatformSensitiveAccessGrant[]>("/platform/sensitive-access/requests/mine"),
  sensitiveAccessRequests: () => request<PlatformSensitiveAccessGrant[]>("/platform/sensitive-access/requests"),
  approveSensitiveAccess: (grantId: string, reason: string) =>
    request<PlatformSensitiveAccessGrant>(`/platform/sensitive-access/requests/${grantId}/approve`, {
      method: "POST", body: JSON.stringify({ reason }),
    }),
  denySensitiveAccess: (grantId: string, reason: string) =>
    request<PlatformSensitiveAccessGrant>(`/platform/sensitive-access/requests/${grantId}/deny`, {
      method: "POST", body: JSON.stringify({ reason }),
    }),
  revokeSensitiveAccess: (grantId: string, reason: string) =>
    request<PlatformSensitiveAccessGrant>(`/platform/sensitive-access/requests/${grantId}/revoke`, {
      method: "POST", body: JSON.stringify({ reason }),
    }),
  organizationEvidence: (organizationId: string) =>
    request<PlatformOrganizationEvidenceBundle>(`/platform/organizations/${organizationId}/evidence`),
  organizationEvidenceDownload: (organizationId: string, evidenceId: string) =>
    request<{ downloadUrl: string; expiresAt: string }>(`/platform/organizations/${organizationId}/evidence/${evidenceId}/download-url`),
  reviewOrganizationEvidence: (organizationId: string, evidenceId: string, decision: 'accepted' | 'rejected', note?: string) =>
    request<PlatformOrganizationEvidence>(`/platform/organizations/${organizationId}/evidence/${evidenceId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, note }),
    }),
  reviewOrganization: (id: string, status: OrganizationStatus, note?: string) =>
    request<PlatformOrganization>(`/platform/organizations/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, note }),
    }),
  users: () => request<PlatformUser[]>("/platform/users"),
  reviewUser: (id: string, decision: "approve" | "reject", note?: string) =>
    request<Pick<PlatformUser, "id" | "fullName" | "email" | "status" | "approvalStatus" | "emailVerifiedAt" | "approvalReviewedAt" | "approvalNote">>(`/platform/users/${id}/approval`, {
      method: "PATCH",
      body: JSON.stringify({ decision, note }),
    }),
  administrators: () => request<Array<{ roleId: string; user: Pick<PlatformUser, "id" | "fullName" | "email" | "status">; permissionKeys: string[] }>>("/platform/administrators"),
  assignAdministrator: (userId: string, reason: string) =>
    request<{ roleId: string; userId: string; role: string }>("/platform/administrators", {
      method: "POST",
      body: JSON.stringify({ userId, reason }),
    }),
  revokeAdministrator: (userId: string) =>
    request<{ userId: string; revoked: boolean }>(`/platform/administrators/${userId}`, { method: "DELETE" }),
  permissions: () => request<PlatformPermission[]>("/platform/permissions"),
  administratorPermissions: (userId: string) =>
    request<Array<Pick<PlatformPermission, "key" | "name">>>(`/platform/administrators/${userId}/permissions`),
  replaceAdministratorPermissions: (userId: string, permissionKeys: string[]) =>
    request<{ userId: string; permissionKeys: string[] }>(`/platform/administrators/${userId}/permissions`, {
      method: "PUT",
      body: JSON.stringify({ permissionKeys }),
    }),
  roleCatalog: () => request<PlatformRoleDefinition[]>("/platform/roles"),
  roleCandidates: () => request<PlatformRoleCandidate[]>("/platform/role-candidates"),
  roleAssignments: () => request<PlatformRoleAssignment[]>("/platform/role-assignments"),
  assignRole: (userId: string, role: string, reason: string) =>
    request<{ id: string; userId: string; role: string }>("/platform/role-assignments", {
      method: "POST", body: JSON.stringify({ userId, role, reason }),
    }),
  revokeRole: (roleId: string, reason: string) =>
    request<{ id: string; revoked: boolean }>(`/platform/role-assignments/${roleId}`, {
      method: "DELETE", body: JSON.stringify({ reason }),
    }),
  roleAssignmentPermissions: (roleId: string) =>
    request<Array<Pick<PlatformPermission, "key" | "name">>>(`/platform/role-assignments/${roleId}/permissions`),
  replaceRoleAssignmentPermissions: (roleId: string, permissionKeys: string[], reason: string) =>
    request<{ id: string; permissionKeys: string[] }>(`/platform/role-assignments/${roleId}/permissions`, {
      method: "PUT", body: JSON.stringify({ permissionKeys, reason }),
    }),
};
