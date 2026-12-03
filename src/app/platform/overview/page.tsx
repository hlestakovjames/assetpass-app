import { PlatformOverview } from "@/components/platform/platform-overview";
import { PlatformPermissionBoundary } from "@/components/platform/platform-permission-boundary";

export const instant = false;

export default function PlatformOverviewPage() {
  return (
    <PlatformPermissionBoundary requiredPermissions={["platform.overview.view"]}>
      <PlatformOverview />
    </PlatformPermissionBoundary>
  );
}
