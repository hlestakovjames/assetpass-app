# AssetPass Application

**Repository:** `hlestakovjames/assetpass-app`  
**Responsibility:** Authenticated AssetPass participant and Platform Administration application.  
**Source baseline:** `main` at `3872be8bf912be3a3c6a2c4546de57729b129575` (4 December 2026).  
**Technology:** Next.js 16.4.6, React 19.3.0, TypeScript 5, Tailwind CSS 4.

## Product boundary

The App contains exactly three operating workspaces:

- **Individual Workspace** — optional personal asset workspace, activated explicitly by the account holder.
- **Organisation Workspace** — organisation-scoped operations for a person with current membership and effective permissions.
- **Platform Administration** — platform governance and delegated administrative operations for currently appointed administrators.

Marketplace is a separate application. Account Center is a separate central account-management application, not a fourth App workspace.

The backend remains authoritative for identity, account status, workspace activation, organisation membership, appointments, permissions, asset records, Marketplace state and consequential actions. A frontend route guard or hidden menu is not an authorization boundary.

The public marketing website is maintained separately in [assetpass-frontend](https://github.com/hlestakovjames/assetpass-frontend).

## Implemented application surfaces

| Route area | Responsibility | Current source status |
|---|---|---|
| `/(auth)` | Sign-in, individual registration, type-first organisation onboarding, email verification, password recovery and reset | Uses shared backend identity/authentication. Mandatory email-verification activation is merged to main. |
| `/account` | Account/context landing, available workspaces, Individual Workspace activation/deactivation, App entitlement and Marketplace participation handoff, organisation claim/status | API-backed account/context surface; central profile/security links to Account Center |
| `/account/profile`, `/account/security` | Legacy central profile/security paths | Compatibility redirects to standalone Account Center |
| `/organization-onboarding/session` | Restricted account-free organisation application/evidence session | Application-scoped session; not a personal account or general authenticated workspace |
| `/individual` | Individual Workspace | Existing workspace foundation; some module destinations remain placeholders |
| `/organization` | Organisation Workspace | Membership/profile foundations exist; some modules remain demo-backed or placeholders |
| `/platform` | Platform Administration | API-backed overview, organisation/user and selected role/access surfaces; reserved modules remain explicitly pending |
| `/marketplace` | Handoff/redirect to the standalone Marketplace application | Not the public Marketplace catalogue or transaction system; Marketplace participant operations remain in the Marketplace repository |

The root route currently directs visitors to sign-in. After authentication, accounts without an active default workspace use `/account` as the safe landing page. A directory or route placeholder does not mean that the module is implemented.

## Registration and activation policy

New individual registrations use the central AssetPass identity and require email verification before protected account access is activated. There is no second generic Platform Administration account-approval gate. Existing unverified accounts retain their separate impact-review treatment; do not forcibly lock them out without an explicit decision.

Organisation-first registration preserves its type-first, step-by-step application flow and does not require a personal AssetPass account at application submission. The representative verifies their mailbox before organisation review. This proves mailbox control only; legal/organisation assurance, evidence review, representative authority, membership and post-approval claim remain separate controls. If the same named representative later creates a central account with the same verified email, the backend can reuse the verified application proof.

The product owner confirmed production verification email receipt, activation-link success, registration and login on 4 December 2026. This is owner-run live acceptance, separate from automated CI. Repeat live checks after material email-provider, sender, DNS, trusted-origin or deployment changes.

## Central Account Center integration

The App exposes **My Account** links from the account landing and workspace navigation. Central profile and account-security management belong exclusively to the standalone [AssetPass Account Center](https://github.com/hlestakovjames/assetpass-account). The App's former duplicate profile/password editors have been removed; compatibility routes redirect to Account Center.

The canonical intended origin is `https://account.assetpass.nexushubgroup.co.ke`. The repository config uses this as its default link destination. GitHub source does not prove live DNS, hosting, production environment or deployment status; verify those externally before describing Account Center as deployed or enabled.

## Shared browser authentication and API proxy

The browser calls the same-origin `/api/v1/*` BFF. The Next.js server forwards only the intended request to the backend and preserves host-only authentication cookies.

Browser code must:
- use the relative `/api/v1` API base;
- keep access tokens in memory only;
- never persist refresh tokens in localStorage, sessionStorage, URLs or client-readable cookies;
- preserve CSRF bootstrap and the exact trusted-Origin contract;
- never call the backend service origin directly from the browser.

Password recovery uses the shared backend:
- `POST /api/v1/auth/password-reset/request`
- `POST /api/v1/auth/password-reset/confirm`
- `POST /api/v1/auth/change-password`

Password reset/change revokes existing refresh-token sessions. Account approval/status, email verification, membership and entitlements are not changed by recovery.

## Workspace and authorization rules

- One person identity may access multiple contexts; do not create separate accounts for Individual, Organisation or Platform capacities.
- An authenticated account may exist without an Individual Workspace.
- Individual Workspace activation/deactivation is an explicit backend operation.
- Organisation access is scoped to the selected organisation and effective membership permissions.
- Context switching is persisted and revalidated by the backend.
- Platform role, organisation role, membership, office/position, Marketplace appointment and permission are distinct.
- Global Administrator is the highest platform RBAC role. Platform Owner is the ownership description/title associated with that top authority, not a separate RBAC role.
- Central Platform Administrators receive only explicit permissions within their hard ceiling.
- Marketplace Administrator is a separate Marketplace-scoped appointment, not a Platform Role.
- Private individual/organisation records remain subject to purpose-, resource-, privacy- and audit-controlled access.
- The App's UI permission boundaries improve navigation only; backend guards enforce the actual permission and scope.

## Current implementation limitations

The repository intentionally contains a mixture of implemented flows, prototype support and reserved destinations. In particular:
- the organisation demo provider/data must not be mistaken for authoritative backend records;
- some Individual, Organisation and Platform module destinations remain static integration-pending pages;
- Marketplace listing, offer, transaction, payment, agreement and fulfilment records are not owned by this App;
- the App's Marketplace Administrator appointment-management UI remains in an open feature PR and is not yet a merged mainline capability;
- public Marketplace discovery belongs to the separate Marketplace repository.

## Local development

Requires Node.js 22+ and npm.

```bash
npm ci
```

Configure `.env.local`:

```dotenv
ASSET_PASS_BACKEND_ORIGIN=http://localhost:3001
ASSET_PASS_PUBLIC_ORIGIN=http://localhost:3000
NEXT_PUBLIC_ASSETPASS_MARKETPLACE_ORIGIN=https://marketplace.assetpass.nexushubgroup.co.ke
NEXT_PUBLIC_ASSETPASS_ACCOUNT_ORIGIN=https://account.assetpass.nexushubgroup.co.ke
```

The backend origin and App public origin are server-side BFF configuration. The two `NEXT_PUBLIC_*` values are public application link origins, not API credentials. Never set a browser API base directly to the backend origin.

Start the application:

```bash
npm run dev
```

Open `http://localhost:3000`.

Available package scripts:

```bash
npm run lint
npm run build
npm run start
```

GitHub Actions also runs the repository's session-proxy regression scripts. See `.github/workflows/ci.yml` for the exact current test commands.

## Deployment and validation boundary

Vercel Git deployments are restricted to `main` in `vercel.json`; feature and pull-request branches remain available for GitHub Actions validation but must not trigger Vercel deployments.

The inspected App main commit has a successful GitHub Actions CI run. This does not prove a production deployment or live browser journey. Verify Vercel deployment, exact environment variables, DNS, backend trusted origins and deployed browser behavior separately.

## Documentation

- [Central AssetPass documentation](https://github.com/hlestakovjames/assetpass-docs) — approved six-phase roadmap, requirements, architecture, API contracts, data model and acceptance criteria.
- [Global Administrator module architecture](docs/global-administrator-module-architecture.md) — target Platform Administration information architecture and role boundaries.
- [Navigation readiness architecture](docs/navigation-readiness-architecture.md) — current route/readiness boundaries.
- [Frontend architecture conventions](src/ARCHITECTURE.md) — route, feature, presentation and API-client structure.

Update the affected documentation, tests, route/API contracts and security notes in the same delivery unit as every source change. The owner-approved six-phase roadmap remains authoritative; Phase 1 is Identity and Organisational Management and must not absorb Phase 2 asset-lifecycle implementation.


## Marketplace Administrator management — current-main integration
The Roles & permissions workspace exposes a separate Marketplace Administrator appointment surface. The current App route boundary remains in place, and the Global Administrator must have the effective `platform.roles.read` permission resolved by the Backend identity contract. Appointment, permission replacement and revocation use the Backend Marketplace Administrator API; only Marketplace-scoped permissions are selectable. This branch adds browser coverage for the appointment lifecycle, invalid permission scope, CSRF and non-Global-Administrator access. The Backend remains the authorization and audit enforcement point.
