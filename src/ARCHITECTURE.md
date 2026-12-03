# AssetPass frontend architecture

This directory structure is the baseline for the AssetPass application. It separates route composition, presentation components, domain features and backend communication.

## Application routes — `app/`

- `(auth)/`: login, registration, password recovery and reset routes. The route group does not add an `/auth` URL segment.
- `platform/`: global platform administration workspace.
- `organization/`: organization-owned asset lifecycle workspace.
- `individual/`: individual asset ownership workspace.
- `marketplace/`: public asset discovery and published listings.
- `account/`: authenticated account landing, available workspace contexts, and Individual Workspace activation controls.

Each workspace owns its layout and route entry points. Route folders may remain intentionally empty until their module is implemented. Existing routes must remain functional during the structural rollout.

## Presentation — `components/`

- `ui/`: foundational design-system primitives.
- `shared/`: presentation components reused across workspaces.
- `platform/`, `organization/`, `individual/`, `marketplace/`: workspace-specific presentation components.

## Domain functionality — `features/`

- `authentication/`: sign-in, session restoration, identity resolution, account context and workspace activation API workflows.
- `organizations/`: organization registration and organization domain state.
- `assets/`: asset records and lifecycle workflows.
- `custody/`: assignments, custody and transfers.
- `maintenance/`: inspections and maintenance workflows.
- `marketplace/`: listing and discovery domain logic.
- `reporting/`: report definitions and reporting workflows.

## Shared application infrastructure

- `hooks/`: reusable React hooks.
- `lib/`: shared utilities and infrastructure.
- `services/`: API clients and backend communication.
- `types/`: shared TypeScript types.
- `config/`: application configuration.

## Architecture boundaries

- Pages and layouts in `app/` compose components and features; they should not become large containers for unrelated UI and business logic.
- `components/` owns reusable presentation, not backend persistence or domain workflows.
- `features/` owns domain-specific behavior and state.
- `services/` communicates with the AssetPass backend; `lib/` provides shared infrastructure.
- Marketplace discovery is public. Platform, organization and individual access must ultimately be enforced by backend-backed authentication and authorization, not merely by hiding navigation.
- Account identity and authentication do not imply an activated Individual Workspace. Accounts without an available default context land at `/account`.
- `IndividualWorkspaceGuard` is a client navigation guard only. The backend must enforce active workspace state on every personal workspace API; the existing personal asset registration/list endpoints use a server-side active-workspace guard.
- The auth client may refresh the resolved identity after workspace lifecycle commands, but it must not own or infer workspace activation state.
- A directory placeholder indicates an architectural location only. It does not mean the module is implemented.


## Shared workspace context control

`components/shared/workspace-context-switcher.tsx` is the common workspace-context control used by the Individual, Organisation and Platform Administration shells. It renders only the authenticated identity's backend-resolved `availableWorkspaces`. A selection is persisted through the existing `selectWorkspaceContext` API workflow, which calls the backend context-selection endpoint and refreshes the resolved identity before navigation.

Do not infer access from a role label, a route, or a hidden navigation item. Backend context selection and resource-level permission checks remain authoritative. Organisation access remains scoped to the selected organisation and its effective membership permissions. The context enum remains exactly `platform`, `individual` and `organization`; Marketplace is a separate application/domain, not a fourth App workspace.


### Permission-aware workspace navigation

Platform Administration navigation is filtered by the effective `platformPermissions` returned by the backend identity response. Menu visibility is not authorization: API calls remain subject to the backend's exact permission grant, per-role ceiling and sensitive-access checks. Organization operations must use the permission list resolved for the selected organization; platform permissions must never be reused as organization permissions. A role label alone is never sufficient to expose an action.


### Selected-context route enforcement

- Individual and Platform Administration route guards require the corresponding backend-selected session context.
- Organisation detail routes require an available active organisation workspace and a selected organisation context whose ID matches the route.
- `/organization/overview` remains a membership-discovery page; opening a specific organisation persists that exact context before navigation.
- Mobile cross-workspace links use the existing backend context-selection workflow before navigating to a different available context.
- Route guards are client-side navigation controls only. Backend authorization remains authoritative for every resource and operation.


## Platform Administration route composition

The active Platform Administration route set is composed from explicit page routes and the shared `PlatformPermissionBoundary`. Each implemented page declares the exact effective permission keys required to mount its child screen. The boundary reads the backend-resolved identity permissions and prevents unauthorized child data-loading effects from running on direct navigation. The permission-filtered navigation and route boundary are both client-side usability controls; every backend endpoint remains responsible for authorization, role ceilings, purpose-bound sensitive access, CSRF and resource scope.

The platform layout requires authenticated identity and the selected `platform` workspace context. It does not mount organization demo state. The catch-all `/platform/[module]` route resolves only known reserved module slugs to static integration-pending destinations; unknown slugs return not-found. No planned slug may fall through to the retired sample-data console. Promote a reserved route to a live feature only after its API, permission contract, acceptance criteria and tests exist.

The current API-backed Platform Administration pages are overview, organizations, registrations, users and roles/permissions. The effective permission requirements are recorded in the App README and the cross-repository Platform Administration architecture. The target eight responsibility domains and their future submodules remain architecture, not a statement that every module is live.

## App-wide navigation readiness

`config/workspace-navigation.ts` is the single route catalogue for Individual, Organisation and Platform Administration. Shared navigation components render the same registry on desktop and mobile. Entries are marked `implemented` or `pending`; pending destinations are non-interactive and render a static integration-pending page without fabricated data or speculative API calls.

Organisation route templates are resolved with the selected organisation ID and use permissions returned by the organisation workspace API. Platform entries use backend-resolved effective platform permissions. The registry does not infer authority from role names and does not replace route guards or backend authorization.

See [docs/navigation-readiness-architecture.md](../docs/navigation-readiness-architecture.md) for the complete route inventory and promotion criteria.

Shared presentation primitives are available in `components/shared/workspace-primitives.tsx` for page headings, panels, filters, forms, tables, tabs, status indicators and action menus. They must remain domain-agnostic; feature modules own data loading and backend operations.
