import type { ReactNode } from "react";
import { IndividualWorkspaceShell } from "@/components/individual/individual-workspace-shell";
import { AuthGuard } from "@/features/authentication/auth-guard";
import { IndividualWorkspaceGuard } from "@/features/authentication/individual-workspace-guard";

export default function IndividualLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthGuard>
      <IndividualWorkspaceGuard>
        <IndividualWorkspaceShell>{children}</IndividualWorkspaceShell>
      </IndividualWorkspaceGuard>
    </AuthGuard>
  );
}
