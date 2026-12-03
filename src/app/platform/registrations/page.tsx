import { OrganizationManagement } from "@/components/platform/organization-management";
import { PlatformPermissionBoundary } from "@/components/platform/platform-permission-boundary";

export const instant = false;

export default function RegistrationsPage() {
  return (
    <PlatformPermissionBoundary requiredPermissions={["platform.organizations.read", "platform.organizations.review"]}>
      <OrganizationManagement pendingOnly />
    </PlatformPermissionBoundary>
  );
}
