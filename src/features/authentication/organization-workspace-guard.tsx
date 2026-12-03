"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

export function OrganizationWorkspaceGuard({ children, organizationId }: { children: ReactNode; organizationId: string }) {
  const router = useRouter();
  const { user, status } = useAuth();
  const availableOrganization = user?.availableWorkspaces?.find(
    (workspace) => workspace.type === "organization" && workspace.id === organizationId,
  );
  const hasSelectedOrganizationContext = Boolean(
    user?.selectedWorkspace?.type === "organization" &&
    user.selectedWorkspace.id === organizationId,
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status === "authenticated" && !availableOrganization) {
      router.replace("/organization/overview");
      return;
    }
    if (status === "authenticated" && !hasSelectedOrganizationContext) {
      router.replace(user?.selectedWorkspace?.href ?? "/account");
    }
  }, [
    status,
    organizationId,
    availableOrganization,
    hasSelectedOrganizationContext,
    user?.selectedWorkspace?.href,
    router,
  ]);

  if (
    status !== "authenticated" ||
    (!availableOrganization || !hasSelectedOrganizationContext)
  ) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p className="text-sm text-slate-500" role="status">
          Verifying your selected Organisation Workspace context…
        </p>
      </main>
    );
  }

  return <>{children}</>;
}
