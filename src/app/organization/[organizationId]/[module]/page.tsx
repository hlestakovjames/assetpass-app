import { renderPendingWorkspaceModule } from "@/components/shared/workspace-module-pending-page";

export const instant = false;

export default async function OrganizationModulePage({
  params,
}: {
  params: Promise<{ organizationId: string; module: string }>;
}) {
  const { module } = await params;
  return renderPendingWorkspaceModule("organization", module);
}
