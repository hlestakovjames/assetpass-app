import { WorkspaceModulePendingPage } from "@/components/shared/workspace-module-pending-page";
import { AuthGuard } from "@/features/authentication/auth-guard";

export default function AccountNotificationsPage() {
  return (
    <AuthGuard>
      <main className="min-h-screen bg-slate-50 p-4 sm:p-8">
        <div className="mx-auto max-w-5xl">
          <WorkspaceModulePendingPage
            workspace="individual"
            title="Notifications"
            summary="Workspace invitations, account notices, review updates and action reminders."
          />
        </div>
      </main>
    </AuthGuard>
  );
}
