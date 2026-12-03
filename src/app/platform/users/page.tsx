import { UserManagement } from "@/components/platform/user-management";
import { PlatformPermissionBoundary } from "@/components/platform/platform-permission-boundary";

export const instant = false;

export default function UsersPage() {
  return (
    <PlatformPermissionBoundary requiredPermissions={["platform.users.read"]}>
      <UserManagement />
    </PlatformPermissionBoundary>
  );
}
