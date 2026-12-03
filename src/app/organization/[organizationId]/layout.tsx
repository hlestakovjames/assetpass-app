import type { ReactNode } from "react";
import { OrganizationWorkspaceShell } from "@/components/organization/organization-workspace-shell";
import { OrganizationWorkspaceGuard } from "@/features/authentication/organization-workspace-guard";

// Organisation detail routes are scoped to the backend-selected organisation context.
export const instant = false;

export default async function OrganizationDetailLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  return (
    <OrganizationWorkspaceGuard organizationId={organizationId}>
      <OrganizationWorkspaceShell organizationId={organizationId}>
        {children}
      </OrganizationWorkspaceShell>
    </OrganizationWorkspaceGuard>
  );
}
