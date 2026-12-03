import type { ReactNode } from "react";
import { OrganizationWorkspaceGuard } from "@/features/authentication/organization-workspace-guard";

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
      {children}
    </OrganizationWorkspaceGuard>
  );
}
