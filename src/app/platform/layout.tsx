import { Suspense, type ReactNode } from "react";
import { AuthGuard } from "@/features/authentication/auth-guard";
import { PlatformWorkspaceGuard } from "@/features/authentication/platform-workspace-guard";

function PlatformLoadingState() {
  return (
    <main
      className="flex min-h-screen items-center justify-center"
      aria-busy="true"
      aria-live="polite"
    >
      <p>Loading AssetPass platform...</p>
    </main>
  );
}

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <PlatformWorkspaceGuard>
        <Suspense fallback={<PlatformLoadingState />}>{children}</Suspense>
      </PlatformWorkspaceGuard>
    </AuthGuard>
  );
}
