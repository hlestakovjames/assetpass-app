const ACCOUNT_CENTER_URL = `${(process.env.NEXT_PUBLIC_ASSETPASS_ACCOUNT_ORIGIN || "https://account.assetpass.nexushubgroup.co.ke").replace(/\/$/, "")}/`;

export type AppWorkspace = "individual" | "organization" | "platform";
export type NavigationReadiness = "implemented" | "pending";

export type WorkspaceNavigationItem = {
  key: string;
  label: string;
  group: string;
  href: string;
  readiness: NavigationReadiness;
  permissionKeys: readonly string[];
  summary: string;
};

const item = (
  key: string,
  label: string,
  group: string,
  href: string,
  readiness: NavigationReadiness,
  summary: string,
  permissionKeys: readonly string[] = [],
): WorkspaceNavigationItem => ({
  key, label, group, href, readiness, summary, permissionKeys,
});

/**
 * Product-wide route catalogue. "pending" entries reserve destinations and
 * describe intended capabilities; they do not imply that a feature/API exists.
 * Effective permissions remain backend-resolved and are never inferred here.
 */
export const WORKSPACE_NAVIGATION: Record<AppWorkspace, readonly WorkspaceNavigationItem[]> = {
  individual: [
    item("overview", "Overview", "Workspace", "/individual/overview", "implemented", "Personal workspace summary."),
    item("assets", "My assets", "Asset management", "/individual/assets", "pending", "Personal asset register; awaits the asset registry API."),
    item("registration", "Register an asset", "Asset management", "/individual/registration", "pending", "Asset registration and human verification workflow."),
    item("identification", "Asset identification", "Asset management", "/individual/identification", "pending", "QR and barcode identity, including replacement and recovery."),
    item("ownership", "Ownership & lifecycle history", "Asset management", "/individual/ownership", "pending", "Verified ownership and lifecycle event history."),
    item("transfers", "Transfers & custody", "Operations", "/individual/transfers", "pending", "Transfer, handover and custody workflows."),
    item("maintenance", "Maintenance & repairs", "Operations", "/individual/maintenance", "pending", "Maintenance schedules, inspections and repair records."),
    item("documents", "Documents & evidence", "Records", "/individual/documents", "pending", "Private asset documents and evidence."),
    item("marketplace", "Marketplace participation", "Marketplace", "/individual/marketplace", "pending", "Individual Marketplace participation settings and activity."),
    item("saved-listings", "Saved listings & enquiries", "Marketplace", "/individual/saved-listings", "pending", "Saved listings and enquiry history."),
    item("notifications", "Notifications", "Account", "/account/notifications", "pending", "Workspace notifications and action reminders."),
    item("my-account", "My Account", "Account", ACCOUNT_CENTER_URL, "implemented", "Manage your central AssetPass identity and security in Account Center."),
  ],
  organization: [
    item("overview", "Overview", "Workspace", "/organization/overview", "implemented", "Discover and open an available organisation workspace."),
    item("assets", "Asset register", "Asset management", "/organization/:organizationId/assets", "pending", "Organisation asset register; awaits Phase 2 APIs."),
    item("registration", "Asset registration", "Asset management", "/organization/:organizationId/registration", "pending", "Organisation asset registration and verification."),
    item("identification", "Asset identification", "Asset management", "/organization/:organizationId/identification", "pending", "QR/barcode assignment and identity recovery."),
    item("lifecycle", "Asset lifecycle", "Asset management", "/organization/:organizationId/lifecycle", "pending", "Lifecycle events, status and history."),
    item("departments", "Departments & locations", "Organisation operations", "/organization/:organizationId/departments", "pending", "Organisational structure and location management."),
    item("custody", "Allocation & custody", "Organisation operations", "/organization/:organizationId/custody", "pending", "Asset assignment, custody and accountability."),
    item("transfers", "Transfers", "Organisation operations", "/organization/:organizationId/transfers", "pending", "Internal and external asset transfers."),
    item("maintenance", "Maintenance", "Organisation operations", "/organization/:organizationId/maintenance", "pending", "Maintenance plans, inspections and repairs."),
    item("disposal", "Disposal & retirement", "Organisation operations", "/organization/:organizationId/disposal", "pending", "Controlled disposal and retirement workflows."),
    item("documents", "Documents & evidence", "Records & oversight", "/organization/:organizationId/documents", "pending", "Organisation and asset records with scoped evidence access."),
    item("members", "Members & invitations", "Governance", "/organization/:organizationId/members", "implemented", "Membership and invitation management.", ["organization.members.read"]),
    item("roles", "Roles & permissions", "Governance", "/organization/:organizationId/roles", "pending", "Organisation-scoped role and permission administration."),
    item("marketplace", "Marketplace participation", "Marketplace", "/organization/:organizationId/marketplace", "pending", "Organisation participation and representative controls."),
    item("reports", "Reports & analytics", "Records & oversight", "/organization/:organizationId/reports", "pending", "Organisation asset and operations reporting."),
    item("audit", "Audit trail", "Records & oversight", "/organization/:organizationId/audit", "pending", "Organisation-scoped audit history."),
    item("settings", "Organisation settings", "Governance", "/organization/:organizationId/settings", "pending", "Organisation profile and operational settings."),
    item("my-account", "My Account", "Account", ACCOUNT_CENTER_URL, "implemented", "Manage your central AssetPass identity and security in Account Center."),
  ],
  platform: [
    item("overview", "Overview", "Executive oversight", "/platform/overview", "implemented", "Permission-scoped platform overview.", ["platform.overview.view"]),
    item("organizations", "Organisation management", "Organisation governance", "/platform/organizations", "implemented", "Organisation directory.", ["platform.organizations.read"]),
    item("registrations", "Registration & verification", "Organisation governance", "/platform/registrations", "implemented", "Organisation registration review.", ["platform.organizations.read", "platform.organizations.review"]),
    item("users", "User management", "Identity & access", "/platform/users", "implemented", "Platform user directory.", ["platform.users.read"]),
    item("roles-permissions", "Roles & permissions", "Identity & access", "/platform/roles-permissions", "implemented", "Platform role and permission administration.", ["platform.roles.read"]),
    item("administrators", "Administrator appointments", "Identity & access", "/platform/administrators", "pending", "Delegated platform administrator appointment management."),
    item("ownership-governance", "Governance & succession", "Organisation governance", "/platform/ownership-governance", "pending", "Protected ownership and succession governance."),
    item("security", "Sensitive access requests", "Security & compliance", "/platform/security", "pending", "Purpose-bound access requests and review."),
    item("audit-logs", "Audit & security", "Security & compliance", "/platform/audit-logs", "pending", "Audit records, security events and review."),
    item("authentication", "Authentication & sessions", "Identity & access", "/platform/authentication", "pending", "Authentication, session and account-security operations."),
    item("compliance", "Compliance & data governance", "Security & compliance", "/platform/compliance", "pending", "Compliance controls and data governance."),
    item("asset-analytics", "Global asset analytics", "Executive oversight", "/platform/asset-analytics", "pending", "Cross-platform asset analytics; depends on asset-domain data."),
    item("reports", "Reports & analytics", "Executive oversight", "/platform/reports", "pending", "Platform-wide reporting and analytics."),
    item("configuration", "Platform configuration", "Platform operations", "/platform/configuration", "pending", "Platform-wide configuration controls."),
    item("integrations", "Integrations & API management", "Platform operations", "/platform/integrations", "pending", "Integration credentials, endpoints and health."),
    item("operations", "System health & operations", "Platform operations", "/platform/operations", "pending", "System health, background jobs and operational controls."),
    item("communications", "Communications & notifications", "Platform operations", "/platform/communications", "pending", "Platform announcements and notification templates."),
    item("marketplace", "Marketplace administration", "Product governance", "/platform/marketplace", "pending", "Marketplace operational governance, separate from Marketplace Administrator appointments."),
    item("subscriptions", "Subscriptions & plans", "Product governance", "/platform/subscriptions", "pending", "Commercial plans and subscription administration."),
    item("support", "Support & resolution", "Support", "/platform/support", "pending", "Support cases, disputes and escalations."),
    item("settings", "Platform settings", "Platform operations", "/platform/settings", "pending", "Platform settings and regional configuration."),
    item("my-account", "My Account", "Account", ACCOUNT_CENTER_URL, "implemented", "Manage your central AssetPass identity and security in Account Center."),
  ],
};

export function resolveWorkspaceNavigationHref(
  item: WorkspaceNavigationItem,
  organizationId?: string,
): string {
  return item.href.replace(":organizationId", encodeURIComponent(organizationId ?? ""));
}

export function visibleNavigationItems(
  workspace: AppWorkspace,
  effectivePermissions: readonly string[] = [],
  organizationId?: string,
): WorkspaceNavigationItem[] {
  return WORKSPACE_NAVIGATION[workspace]
    .filter((entry) => entry.readiness === "pending" || entry.permissionKeys.every((key) => effectivePermissions.includes(key)))
    .map((entry) => ({ ...entry, href: resolveWorkspaceNavigationHref(entry, organizationId) }));
}

export function groupNavigationItems(items: readonly WorkspaceNavigationItem[]) {
  const groups = new Map<string, WorkspaceNavigationItem[]>();
  for (const entry of items) {
    const group = groups.get(entry.group) ?? [];
    group.push(entry);
    groups.set(entry.group, group);
  }
  return Array.from(groups, ([title, entries]) => ({ title, items: entries }));
}
