"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

export function OrganizationWorkspaceGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, status } = useAuth();
  const segments = pathname.split("/").filter(Boolean);
  const organizationId =
    segments[0] === "organization" && segments[1] && segments[1] !== "overview"
      ? segments[1]
      : null;
  const availableOrganization = organizationId
    ? user?.availableWorkspaces?.find(
        (workspace) => workspace.type === "organization" && workspace.id === organizationId,
      )
    : null;
  const hasSelectedOrganizationContext = Boolean(
    organizationId &&
    user?.selectedWorkspace?.type === "organization" &&
    user.selectedWorkspace.id === organizationId,
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status === "authenticated" && organizationId && !availableOrganization) {
      router.replace("/organization/overview");
      return;
    }
    if (status === "authenticated" && organizationId && !hasSelectedOrganizationContext) {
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
    (organizationId && (!availableOrganization || !hasSelectedOrganizationContext))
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
