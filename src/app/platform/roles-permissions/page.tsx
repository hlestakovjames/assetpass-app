import { RolesPermissionsManagement } from "@/components/platform/roles-permissions-management";
import { PlatformPermissionBoundary } from "@/components/platform/platform-permission-boundary";

export const instant = false;

export default function RolesPermissionsPage() {
  return (
    <PlatformPermissionBoundary requiredPermissions={["platform.roles.read"]}>
      <RolesPermissionsManagement />
    </PlatformPermissionBoundary>
  );
}
