import { renderPendingWorkspaceModule } from "@/components/shared/workspace-module-pending-page";

export default async function PlatformModulePage({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module } = await params;
  return renderPendingWorkspaceModule("platform", module);
}
