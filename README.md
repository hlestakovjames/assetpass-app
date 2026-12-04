# AssetPass Application

**Repository:** `hlestakovjames/assetpass-app`  
**Application responsibility:** Authenticated AssetPass participant, Individual Workspace, Organisation Workspace and Platform Administration experiences.  
**Implementation status:** Early application foundation with a mixture of working flows, demo-backed views and route placeholders.

## Responsibility boundary

This repository owns the authenticated application experience:
- Sign-in, registration, email verification and account recovery UI.
- Authenticated account and context experience, including a My Account link to the standalone Account Center.
- Optional Individual Workspace.
- Organisation Workspaces and membership/asset workflows.
- Platform Administration Workspace.
- Authenticated Marketplace participation surfaces.
- Shared application shell, components, feature modules and backend API clients.

The backend remains authoritative for identity, workspace activation, membership, appointments, permissions, asset records, marketplace state and consequential actions. A frontend guard or hidden menu is not an authorization boundary.

The public marketing website is maintained separately in [assetpass-frontend](https://github.com/hlestakovjames/assetpass-frontend).

## Registration activation policy — implemented on main; owner-confirmed live acceptance on 4 December 2026

Both individual and organization registrations use the same central AssetPass identity model. The registering person's email must be verified before protected account access is activated. Email verification is the single routine account-activation gate for new registrations; a second general Platform Administration approval is not required. Pre-existing unverified accounts are not forcibly locked out by this rollout and require a separate impact decision before enforcement is extended to them. Organization evidence/identity assurance, representative authority, membership and privileged role grants remain separate domain controls and do not replace email verification. The organization-first UI preserves its existing type-first, step-by-step application workflow. It remains account-free during application submission, but representative email verification is mandatory before the application enters organisation review. When the named representative later creates a central AssetPass account using the same name and email, the backend reuses that verified mailbox proof to activate the account without a second verification link. The backend and App implementation is merged to `main`; backend/App/Marketplace main-head CI passed. The product owner confirmed live email receipt, activation-link consumption, registration and login on 4 December 2026. Repeat live checks after material email/provider or deployment changes.

## Current route groups

| Route group | Responsibility | Current status |
|---|---|---|
| `/(auth)` | Login, registration, email verification, forgot-password and reset-password | Shared backend authentication and mandatory email-verification activation are merged on `main`; owner-confirmed live email activation and login succeeded on 4 December 2026 |
| `/account` | Account home, available contexts and Individual Workspace activation | API-backed account/context landing and workspace controls; links central identity settings to Account Center |
| `/account/profile`, `/account/security` | Legacy central profile/security routes | Redirect to the standalone Account Center; App no longer owns duplicate central profile or password editors |
| `/individual` | Individual workspace and asset experience | Early route/component foundation |
| `/organization` | Organisation workspace, members and assets | Some API-backed and some demo/placeholder areas |
| `/platform` | Platform Administration Workspace | Existing console foundation with placeholder module routes |
| `/marketplace` | Marketplace participant experience | Route/feature placeholder; must use shared Marketplace domain |

The root route currently redirects to `/login`. After authentication, accounts with no active workspace are directed to `/account`. Several route folders contain only `.gitkeep`; these are planned locations, not implemented features.

## Current frontend structure

- `src/app/`: Next.js routes and layouts.
- `src/components/`: shared and workspace-specific presentation components.
- `src/features/`: feature-specific state and behavior.
- `src/features/authentication/`: authentication client/provider/guards and registration reference data.
- `src/features/organizations/`: organization API, demo data and demo provider.
- `src/features/platform/`: platform API.
- `src/app/platform/`: administration route group.
- `src/ARCHITECTURE.md`: frontend structural conventions.

The organization demo provider and demo data are explicitly prototype support. They must not be mistaken for authoritative backend records.

## Technology

- Next.js 16.4.6
- React 19.3.0
- TypeScript 5
- Tailwind CSS 4
- next-themes

## Local development

Requires Node.js 22 and npm.

```bash
npm ci
```

Configure the same-origin API proxy in a local `.env.local` file:

```dotenv
ASSET_PASS_BACKEND_ORIGIN=http://localhost:3001
ASSET_PASS_PUBLIC_ORIGIN=http://localhost:3000
NEXT_PUBLIC_ASSETPASS_ACCOUNT_ORIGIN=https://account.assetpass.nexushubgroup.co.ke
```

The browser calls `/api/v1/*` on the App origin. The Next.js BFF forwards requests to the backend and preserves the host-only authentication cookies. `NEXT_PUBLIC_ASSETPASS_ACCOUNT_ORIGIN` points My Account links and legacy central profile/security redirects to the standalone Account Center. The canonical intended Account Center host is configured as the default link origin in source. GitHub does not establish its live DNS, hosting, environment or deployment state; verify those externally before describing it as deployed. Do not set `NEXT_PUBLIC_API_BASE_URL` to the backend origin. In production, configure the two server-only variables to the exact deployed backend and App origins.

Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Available scripts:

```bash
npm run lint
npm run build
npm run start
```


### Shared browser authentication and password recovery

The App browser uses a same-origin BFF route at `/api/v1/*`. Configure `ASSET_PASS_BACKEND_ORIGIN` and `ASSET_PASS_PUBLIC_ORIGIN` in the server environment. Browser code must use the relative `/api/v1` API base; do not point the browser directly at the backend origin or persist refresh tokens in browser storage.

Password recovery uses the shared backend endpoints:
- `POST /api/v1/auth/password-reset/request` — generic response to prevent account enumeration.
- `POST /api/v1/auth/password-reset/confirm` — single-use, short-lived token.
- `POST /api/v1/auth/change-password` — current-password verification, CSRF and authenticated session required.

Reset/change revokes all existing sessions. The user must sign in again. Account approval/status is not changed by recovery.

## Core alignment rules

- One persistent person identity/account may access multiple contexts; do not create duplicate accounts for individual, organisation or platform capacities.
- An authenticated account may exist without an Individual Workspace.
- `/account` is the safe landing for authenticated accounts with no active default workspace.
- Individual Workspace routes are guarded by server-resolved activation state; client guards improve navigation but do not replace backend authorization.
- Individual and organisation contexts can be established independently and linked later through verified identity/authority workflows.
- Context switching must revalidate access with the backend.
- Platform role, organisation role, membership, office/position and permission are distinct.
- Global Administrator is the highest platform role and retains all registered platform operational permissions; Platform Owner is the ownership description/title associated with that top authority, not a separate RBAC role. Central Platform Administrators are delegated administrators with individually assigned permissions. Private individual and organisation record access remains separately purpose-, resource-, privacy- and audit-controlled.
- Marketplace public discovery and authenticated participation use the same authoritative Marketplace domain.
- Do not present demo data as live production data.
- AI recommendations must not silently perform consequential operations.

## Validation

```bash
npm run lint
npm run build
```

The repository includes a GitHub Actions workflow for lint and production-build validation. A successful CI run is required before a development pull request is considered ready.

## Next alignment work

1. Validate account landing, context selection and Individual Workspace activation/deactivation against the backend migration and CI.
3. Organisation-first onboarding and representative/authority verification.
4. Verify Global Administrator role and permission alignment against the backend forward migration.
5. Replace demo-backed organisation/platform behavior incrementally as matching backend APIs become available.
6. Implement workspace capabilities against stable API contracts and acceptance tests.

## Source of truth

The expanded product and technical architecture, requirements, API boundaries, data diagrams, decision register and acceptance criteria are maintained in [assetpass-docs](https://github.com/hlestakovjames/assetpass-docs).


Workspace selection is persisted per authenticated session through `POST /api/v1/workspaces/context/select`. The client refreshes `/auth/me` after selection; backend authority checks remain decisive. A session's selected context is carried forward during refresh-token rotation, while other sessions for the same account keep their own selection. The frontend navigation guard is a usability layer, not an authorization boundary.


## Organisation-first onboarding

The registration screen offers the existing separate, type-first organisation application without creating a personal AssetPass account or password during application submission. The established steps remain unchanged: organisation type/status, conditional organisation details, representative identity and authority, review/submission, then the restricted application/evidence session. The application uses the same dependent Country → County/Region → City/Town selectors as individual registration, plus country-specific registration-authority options. It submits the ISO 3166-1 alpha-2 country code and resolved location names; if the location reference service is unavailable or a value is missing, manual entry remains available. The representative supplies their email, confirms authority and acknowledges the privacy notice. AssetPass sends a single-use verification link, and the application cannot enter organisation review until the representative verifies that mailbox. This verification proves mailbox control only; organisation evidence, legal assurance and representative authority remain separate. If the representative later creates a central AssetPass account using the same name and email, the backend reuses the verified application proof to activate that account automatically. Organisation review and the post-review claim invitation govern organisation approval/membership, not account activation. After a successful claim, the app refreshes the resolved identity, selects the newly claimed organisation as the current session context through the backend, and then navigates to that organisation workspace.

The app route `/organization-onboarding/verify` consumes the representative email token, moves the application from `pending_email_verification` to `submitted_for_review`, activates an existing eligible central identity if one already uses that email, and returns a short-lived application-bound restricted session. The app keeps its session token in tab-scoped `sessionStorage` and uses it only for application status and evidence operations. The session is not an AssetPass account or JWT login. When a central account is created later with the same representative name and email, the backend reuses the verified application proof. Private evidence review, session recovery and browser-level end-to-end testing remain outstanding.
## Phase 1 Marketplace participation settings — in development

Draft integration: [PR #27](https://github.com/hlestakovjames/assetpass-app/pull/27), dependent on backend [PR #25](https://github.com/hlestakovjames/assetpass-backend/pull/25).

Account Settings now includes an explicit individual Marketplace opt-in acknowledgement and an opt-out action. The UI distinguishes personal Marketplace participation from the central AssetPass identity, App access, organisation membership and organisation representation. Currently valid organisation representation grants are displayed separately. All changes are sent through the same-origin API BFF with CSRF protection; the backend is authoritative.

App CI and Vercel preview checks passed for the current feature branch. The capability is not yet merged to the shared integration branch or deployed as an enabled production feature.


## Global User Management and account activation

The Global User Management page is a read-only directory for account identity, email-verification state and account status. It no longer exposes an Approve/Reject registration queue or presents internal approval as a sign-in prerequisite. New registrations become active after mandatory email verification; the platform user-directory API has no generic account-approval endpoint. Existing unverified accounts are shown separately and retain their existing access pending a deliberate impact review. Platform role candidates must be active and have a verified email; organisation application review and membership remain separate workflows.


## Shared workspace context switching

The Individual, Organisation and Platform Administration workspace shells expose one shared context switcher. It lists only the workspaces returned for the authenticated identity and changes context by calling `POST /api/v1/workspaces/context/select` through the authenticated same-origin API client. The client refreshes `/auth/me` after the backend confirms the selection, then navigates to the selected workspace. Failed selections leave the current route and context unchanged.

The switcher is navigation support, not an authorization boundary. The backend validates workspace availability, active organisation membership or platform authority, and must continue to enforce permissions and resource scope on every protected API operation. The App retains exactly three workspace context types: `individual`, `organization` and `platform`; Marketplace participation does not create a fourth App context.


### Permission-aware Platform Administration navigation

Platform Administration navigation consumes the backend-resolved `platformPermissions` from `/auth/me`; it does not infer module access from platform role names. Overview summaries load organization and user directory data only when the corresponding read permission is present, and organization review actions are shown only with `platform.organizations.review`. The backend continues to enforce exact permission grants, role ceilings and purpose-bound sensitive-access grants. The App should not expose a module as implemented merely because its architecture has a placeholder route.


### Selected-context route enforcement

The Individual and Platform Administration route guards require the corresponding context to be selected for the current authenticated session. Organisation detail routes additionally require the selected organisation ID to match the route ID and that organisation to remain in the backend-resolved available workspace list. The organisation overview remains a membership-discovery page; opening an organisation first selects its exact context through the backend. Mobile cross-workspace navigation also selects the matching available context before routing. These client guards improve navigation consistency only; backend membership, permission and resource-scope checks remain mandatory.


## Platform Administration dashboard — current implementation

The Platform Administration workspace now uses one active, API-backed shell for the implemented modules. The active navigation is built from the backend-resolved `platformPermissions` in `/auth/me`; it does not infer access from a platform role title. The shared context switcher continues to use only backend-resolved available workspaces and the session-scoped context-selection endpoint.

Implemented route surfaces in this increment:

| Route | Required effective permission(s) | Current capability boundary |
|---|---|---|
| `/platform/overview` | `platform.overview.view` | Permission-scoped organization/user summaries; each directory query additionally requires its own permission and sensitive-access policy |
| `/platform/organizations` | `platform.organizations.read` | Organization directory; private directory access remains purpose-bound except where backend standing authority applies |
| `/platform/registrations` | `platform.organizations.read` and `platform.organizations.review` | Review queue and actions; evidence remains independently purpose-bound |
| `/platform/users` | `platform.users.read` | User directory; private directory access remains separately controlled |
| `/platform/roles-permissions` | `platform.roles.read` | Role and permission management UI; consequential mutations remain backend-authorized and protected by the existing governance contract |

A route-level permission boundary prevents unauthorized child screens from mounting and issuing their data requests when a user opens a URL directly. The backend remains the actual security boundary and must enforce the same permissions, role ceilings, purpose-bound grants, CSRF and resource scope for every API operation. The route boundary is a navigation/data-loading safeguard, not a replacement for server authorization.

The retired legacy 28-entry demo console is no longer the fallback for arbitrary `/platform/:module` URLs. Known reserved module slugs render static integration-pending destinations; unknown slugs return not-found. No sample organizations, local-only review actions or fabricated notifications are rendered. Architectural placeholders are not live capabilities. The Platform Administration layout no longer mounts the organization demo-data provider.

This is an incremental consolidation, not completion of the full target Global Administrator architecture. Global asset analytics, lifecycle, ownership/succession management screens, security, audit, compliance, integrations, operations, commercial settings, support and Marketplace operational modules remain planned or separately implemented only when their backend contracts and permission controls are ready. Marketplace Administrator appointment management remains a separate control-plane feature and must not be conflated with the Marketplace operational dashboard.

Validation passed on App CI run [47172693596](https://github.com/hlestakovjames/assetpass-app/actions/runs/47172693596): `npm run lint`, `npm run build`, and the complete browser-session suite including `node tests/session-proxy/platform-dashboard-permissions.mjs`. No backend permission grants, role assignments, database schema, production data, environment variables or deployments are changed by this frontend increment.

## App-wide navigation readiness

The Individual, Organisation and Platform workspaces now share a central product navigation registry at `src/config/workspace-navigation.ts`. The registry reserves the complete destination structure before each domain feature is delivered. The Individual and Organisation workspaces use a responsive desktop sidebar and mobile navigation drawer; Platform Administration uses the same registry in its existing responsive shell.

Navigation entries have explicit readiness:
- **Implemented** destinations link to existing functionality and are shown only when their effective permission requirements are satisfied.
- **Planned** destinations are visible as non-interactive entries and their reserved routes show an integration-pending page. These pages do not fabricate records, expose pretend actions or call non-existent APIs.
- **Unauthorized** implemented destinations remain hidden and are blocked by the existing route boundary/guard; backend authorization remains authoritative.

Organisation navigation is scoped to the selected organisation and uses the permission list returned for that organisation. Platform navigation continues to use backend-resolved `platformPermissions`, never role names. The App retains only three workspace contexts; Marketplace remains a separate application.

The route catalogue does not change the six-phase roadmap or advance implementation of future asset, lifecycle, analytics or Marketplace capabilities. See [Navigation Readiness Architecture](docs/navigation-readiness-architecture.md) for the route inventory, integration rules and acceptance criteria.

The shared UI foundation also includes reusable page headings, panels, filter bars, form sections, status indicators, data tables, tabs and action menus in `src/components/shared/workspace-primitives.tsx`. These primitives are presentation-only and must be connected to real feature/API contracts when each capability is implemented.

## Browser CSRF recovery

The browser authentication client coalesces concurrent CSRF bootstrap requests. If a state-changing request or refresh-token rotation receives the backend's exact `Invalid CSRF token.` rejection, the client re-reads the same-origin CSRF token and retries once. Other authorization failures are not retried. Backend Origin validation and cookie/header token equality remain mandatory; this client recovery does not weaken server-side CSRF enforcement.
