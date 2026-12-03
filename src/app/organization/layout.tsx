import type { ReactNode } from "react";
import { AuthGuard } from "@/features/authentication/auth-guard";
import { OrganizationWorkspaceGuard } from "@/features/authentication/organization-workspace-guard";

export default function OrganizationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthGuard>
      <OrganizationWorkspaceGuard>{children}</OrganizationWorkspaceGuard>
    </AuthGuard>
  );
}
