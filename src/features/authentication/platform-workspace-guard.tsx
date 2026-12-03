"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

export function PlatformWorkspaceGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, status } = useAuth();
  const hasPlatformWorkspace = Boolean(
    user?.availableWorkspaces?.some((workspace) => workspace.type === "platform"),
  );
  const hasSelectedPlatformContext = user?.selectedWorkspace?.type === "platform";

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status === "authenticated" && (!hasPlatformWorkspace || !hasSelectedPlatformContext)) {
      router.replace(user?.selectedWorkspace?.href ?? "/account");
    }
  }, [status, hasPlatformWorkspace, hasSelectedPlatformContext, user?.selectedWorkspace?.href, router]);

  if (status !== "authenticated" || !hasPlatformWorkspace || !hasSelectedPlatformContext) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p className="text-sm text-slate-500" role="status">
          Verifying your selected Platform Administration context…
        </p>
      </main>
    );
  }

  return <>{children}</>;
}
