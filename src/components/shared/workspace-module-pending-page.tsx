import { notFound } from "next/navigation";
import { WORKSPACE_NAVIGATION, type AppWorkspace } from "@/config/workspace-navigation";

export function getPendingWorkspaceModule(workspace: AppWorkspace, module: string) {
  return WORKSPACE_NAVIGATION[workspace].find(
    (entry) => entry.key === module && entry.readiness === "pending",
  );
}

export function WorkspaceModulePendingPage({
  workspace,
  title,
  summary,
}: {
  workspace: AppWorkspace;
  title: string;
  summary: string;
}) {
  const phase = workspace === "individual" ? "Asset Registry and Identification" :
    workspace === "organization" ? "Asset Registry and Identification" : "The relevant platform capability and API contract";

  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
        {workspace} workspace · destination reserved
      </p>
      <h2 className="mt-3 text-xl font-semibold text-slate-950">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{summary}</p>
      <div className="mt-6 rounded-xl bg-slate-50 p-4">
        <p className="text-sm font-semibold text-slate-800">Integration pending</p>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          This destination is part of the approved product navigation. Its business workflows will be connected when the relevant roadmap phase, backend APIs, permission contract and acceptance tests are ready. No sample records or simulated actions are shown here.
        </p>
        <p className="mt-3 text-xs font-medium text-slate-500">Dependency: {phase}</p>
      </div>
    </section>
  );
}

export function renderPendingWorkspaceModule(workspace: AppWorkspace, module: string) {
  const entry = getPendingWorkspaceModule(workspace, module);
  if (!entry) notFound();
  return <WorkspaceModulePendingPage workspace={workspace} title={entry.label} summary={entry.summary} />;
}
