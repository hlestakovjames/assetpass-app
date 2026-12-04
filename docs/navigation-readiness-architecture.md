# App-wide navigation readiness architecture

**Status:** Navigation foundation implemented on App `main`; reserved module destinations remain pending where no backend-backed feature exists  
**Scope:** AssetPass App Individual, Organisation and Platform workspaces  
**Out of scope:** Marketplace application navigation, backend domain implementation, permission grants, production deployment and changes to the approved six-phase roadmap.

## Decision

The App will establish its complete product navigation and destination structure ahead of feature delivery. Each destination has a stable route, a shared page-shell pattern and an explicit readiness state. Later roadmap work connects real domain services, backend contracts and workflows to those destinations in dependency order.

This is structural readiness, not simulated functionality. Pending pages must not show fabricated records, pretend actions, invented counts or calls to APIs that do not exist.

## Workspace boundaries

The App retains exactly three workspace contexts:

1. Individual
2. Organisation
3. Platform Administration

Marketplace remains a separate application and is not a fourth App workspace. Account/profile/security routes remain central identity/account surfaces rather than another workspace.

## Navigation source of truth

`src/config/workspace-navigation.ts` is the product route catalogue. Each item declares:
- stable key and destination route (organisation routes use an organisation-ID placeholder);
- workspace and navigation group;
- readiness (`implemented` or `pending`);
- backend permission keys where a capability is already implemented;
- a short statement of the intended destination.

The shared navigation components consume this registry. Do not maintain independent hard-coded lists in individual, organisation and platform shells.

## Readiness states

| State | Navigation | Destination | Data and actions |
|---|---|---|---|
| Implemented | Link shown only when required effective permissions are present | Existing route/component | Existing API-backed behavior only |
| Pending | Visible as a non-interactive “Planned” entry | Reserved route renders an integration-pending shell | No fabricated data, business actions or speculative API calls |
| Unauthorized | Implemented item is omitted; direct route is blocked by its existing route boundary where present | No protected child data-loading | Backend remains authoritative |

Pending navigation is product-structure information, not a grant of authority. A pending route exposes only its static description and readiness explanation. It does not expose domain records.

## Workspace navigation scope

### Individual
Overview; My assets; Register an asset; Asset identification; Ownership and lifecycle history; Transfers and custody; Maintenance and repairs; Documents and evidence; Marketplace participation; Saved listings and enquiries; Notifications; Profile and security.

### Organisation
Overview; Asset register; Asset registration; Asset identification; Asset lifecycle; Departments and locations; Allocation and custody; Transfers; Maintenance; Disposal and retirement; Documents and evidence; Members and invitations; Roles and permissions; Marketplace participation; Reports and analytics; Audit trail; Organisation settings.

Organisation-specific destinations are scoped beneath `/organization/{organizationId}`. Implemented links are filtered using the permission list returned for that exact organisation workspace. The active member-management route remains governed by `organization.members.read`. Pending entries do not imply that a permission key or endpoint has already been registered.

### Platform Administration
Overview; Organisation management; Registration and verification; User management; Roles and permissions; Administrator appointments; Governance and succession; Sensitive access requests; Audit and security; Compliance and data governance; Global asset analytics; Reports and analytics; Platform configuration; Integrations and API management; System health and operations; Communications and notifications; Marketplace administration; Subscriptions and plans; Support and resolution; Platform settings.

The five existing API-backed platform destinations retain their exact effective permission boundaries. Pending modules remain non-interactive. Platform role names must never be used to infer module access.

## Responsive behavior

Individual and Organisation workspaces use the same route catalogue on desktop and mobile. Desktop navigation is a persistent workspace sidebar; mobile navigation is a dismissible drawer. The existing backend-backed workspace context switcher remains in the top-level workspace header. Navigation must not change the selected context unless the user deliberately selects a different available workspace.

Platform Administration retains its existing responsive shell and uses the same registry in desktop and mobile navigation.

## Route and integration rules

- Explicit implemented routes take precedence over dynamic pending-module routes.
- Dynamic pending-module routes resolve only known registry keys; unknown slugs return not-found.
- Organisation detail routes remain protected by the selected-organisation guard and require the route organisation ID to match the backend-resolved selected context.
- Individual and Platform routes remain protected by their existing workspace guards.
- Implemented Platform pages retain `PlatformPermissionBoundary` and the exact permission list declared by each page.
- A pending destination may be promoted to implemented only when its requirements, backend API contract, effective permission contract, acceptance tests and documentation are ready.
- Do not move implementation ahead of the owner-approved six-phase roadmap. The navigation catalogue may reserve destinations for later phases without implementing them.

## Shared interface foundations

The shared workspace navigation and pending-destination components establish the first reusable layer. Subsequent increments will add common page headers/breadcrumbs, data tables, search/filter bars, detail panels, forms, tabs, status indicators and action menus as real feature pages require them. Components must remain presentation primitives; domain state and consequential operations belong to feature modules and backend APIs.

## Acceptance criteria

- [ ] Every planned destination in all three App workspaces is represented once in the central registry.
- [ ] Desktop and mobile navigation use the same registry and show the same readiness/permission decisions.
- [ ] Existing implemented routes and API behavior remain unchanged.
- [ ] Implemented items are filtered by backend-resolved effective permissions, not role labels.
- [ ] Organisation links are bound to the selected organisation ID and its permission set.
- [ ] Pending entries are visibly non-interactive and their reserved routes show no fake data/actions.
- [ ] Unknown module slugs return not-found.
- [ ] Existing authentication, context switching, invitation, governance and permission-boundary browser tests continue to pass.
- [ ] README, architecture documentation and cross-repository delivery documentation are updated with each completed increment.

## Delivery sequencing

This navigation-readiness foundation does not change the six-phase roadmap. Phase 2 asset registration/identification, Phase 3 lifecycle operations and later capabilities remain unimplemented until their normal roadmap gates are reached. Marketplace navigation will be addressed in the separate Marketplace repository after the App navigation foundation is reviewed and accepted.

## Shared interface foundations

The shared navigation shell is now paired with reusable presentation primitives in `src/components/shared/workspace-primitives.tsx`: page headings, panels/detail sections, filter bars, form sections, status indicators, data tables, tabs and action menus. These are UI-only building blocks. They do not own domain data, API calls, authorization or consequential business behavior.
