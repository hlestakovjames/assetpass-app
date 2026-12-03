"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

export function IndividualWorkspaceGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, status } = useAuth();
  const individualWorkspace = user?.availableWorkspaces?.find(
    (workspace) => workspace.type === "individual",
  );
  const hasSelectedIndividualContext = Boolean(
    individualWorkspace &&
    user?.selectedWorkspace?.type === "individual" &&
    user.selectedWorkspace.id === individualWorkspace.id,
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status === "authenticated" && (!individualWorkspace || !hasSelectedIndividualContext)) {
      router.replace(user?.selectedWorkspace?.href ?? "/account");
    }
  }, [status, individualWorkspace, hasSelectedIndividualContext, user?.selectedWorkspace?.href, router]);

  if (status !== "authenticated" || !individualWorkspace || !hasSelectedIndividualContext) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p className="text-sm text-slate-500" role="status">
          Verifying your selected Individual Workspace context…
        </p>
      </main>
    );
  }

  return <>{children}</>;
}
