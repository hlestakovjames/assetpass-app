"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/authentication/auth-provider";
import {
  platformGovernanceApi,
  type GlobalAdministratorSuccessionInvitation,
} from "@/features/platform/platform-governance-api";
import { selectWorkspaceContext } from "@/features/authentication/auth-client";

export function GlobalAdministratorSuccessionNotice() {
  const { status, user, refreshIdentity } = useAuth();
  const router = useRouter();
  const [invitations, setInvitations] = useState<GlobalAdministratorSuccessionInvitation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authenticated" || !user?.id) return;

    let active = true;
    platformGovernanceApi.mySuccessionInvitations()
      .then((items) => {
        if (active) {
          setInvitations(items);
          setLoaded(true);
        }
      })
      .catch(() => {
        // Older backend deployments may not expose the succession endpoint yet.
        // Invitation lookup must never block normal sign-in or workspace access.
        if (active) {
          setInvitations([]);
          setLoaded(true);
        }
      })
      
    return () => {
      active = false;
    };
  }, [status, user?.id]);

  async function acceptInvitation(invitation: GlobalAdministratorSuccessionInvitation) {
    setAcceptingId(invitation.id);
    setError(null);
    try {
      await platformGovernanceApi.acceptSuccessionInvitation(invitation.id);
      setInvitations((current) => current.filter((item) => item.id !== invitation.id));
      const refreshedUser = await refreshIdentity();
      const platformWorkspace = refreshedUser.availableWorkspaces.find(
        (workspace) => workspace.type === "platform",
      );
      if (!platformWorkspace) {
        throw new Error("Platform authority was accepted, but no Platform Administration workspace is available.");
      }
      await selectWorkspaceContext(platformWorkspace);
      router.push(platformWorkspace.href);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The succession invitation could not be accepted.");
    } finally {
      setAcceptingId(null);
    }
  }

  if (
    status !== "authenticated" ||
    !user?.id ||
    !loaded ||
    dismissed ||
    invitations.length === 0
  ) return null;

  return (
    <aside
      className="fixed inset-x-3 top-3 z-[120] mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-white p-5 text-slate-900 shadow-2xl"
      role="status"
      aria-live="polite"
      aria-label="Protected governance invitation"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-800">
            Protected governance invitation
          </p>
          <h2 className="mt-1 text-lg font-semibold">
            You have been nominated as AssetPass Global Administrator
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            The current Global Administrator has authorized a proposed transfer of platform authority to your account.
            It will not take effect unless you explicitly accept.
          </p>
          <div className="mt-3 rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Reason provided</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{invitations[0].reason}</p>
          </div>
          {error && <p className="mt-3 text-sm font-medium text-red-700" role="alert">{error}</p>}
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="shrink-0 rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Review this invitation later"
        >
          Later
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Acceptance changes your protected platform authority. It does not grant an Asset Manager role.
        </p>
        <button
          type="button"
          disabled={acceptingId !== null}
          onClick={() => void acceptInvitation(invitations[0])}
          className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {acceptingId === invitations[0].id ? "Accepting..." : "Review and accept"}
        </button>
      </div>
    </aside>
  );
}
