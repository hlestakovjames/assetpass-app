import { notFound } from "next/navigation";
import { PlatformAdminFrame } from "@/components/platform/platform-admin-frame";
import { WorkspaceModulePendingPage } from "@/components/shared/workspace-module-pending-page";
import { getPendingWorkspaceModule } from "@/components/shared/workspace-module-pending-page";

export const instant = false;

export default async function PlatformModulePage({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module } = await params;
  const entry = getPendingWorkspaceModule("platform", module);
  if (!entry) notFound();

  return (
    <PlatformAdminFrame title={entry.label} description={entry.summary}>
      <WorkspaceModulePendingPage
        workspace="platform"
        title={entry.label}
        summary={entry.summary}
      />
    </PlatformAdminFrame>
  );
}
