import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { selectOrganizationContext } from "./select-organization-context.mjs";

const origin = "http://app.localhost:3000";
const organizationId = "app-org-1";
const membershipId = "membership-1";
const userId = "22222222-2222-4222-8222-222222222222";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
let historyRequested = false;

try {
  await page.route("**/api/v1/organizations/app-org-1**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === `/api/v1/organizations/${organizationId}`) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        organization: { id: organizationId, displayName: "History Test Organization", category: "company", city: "Nairobi", county: "Nairobi", status: "active" },
        membership: { id: "owner-membership", status: "active", joinedAt: "2026-01-01T00:00:00.000Z" },
        roles: [{ key: "asset_manager", name: "Asset Manager" }],
        governancePosition: null,
        permissions: ["organization.members.read", "organization.members.manage", "organization.roles.read"],
      }) });
    }
    if (path.endsWith("/members") && request.method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{
        id: membershipId, status: "active", joinedAt: "2026-01-01T00:00:00.000Z",
        createdAt: "2026-01-01T00:00:00.000Z",
        user: { id: userId, fullName: "History Member", email: "history.member@example.test", status: "active" },
        roles: [{ key: "asset_custodian", name: "Asset Custodian" }],
      }]) });
    }
    if (path.endsWith("/roles") && request.method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    }
    if (path.endsWith(`/members/${membershipId}/history`) && request.method() === "GET") {
      historyRequested = true;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        membership: { id: membershipId, organizationId, userId, status: "active", firstJoinedAt: "2026-01-01T00:00:00.000Z", createdAt: "2026-01-01T00:00:00.000Z" },
        events: [{
          id: "event-1", eventSequence: "1", eventType: "membership_reactivated",
          previousStatus: "suspended", newStatus: "active", actorUserId: "owner-user",
          reason: "Access restored after review.", metadata: null,
          effectiveAt: "2026-02-01T10:00:00.000Z", recordedAt: "2026-02-01T10:00:00.000Z",
        }],
        roleAssignments: [{
          id: "assignment-1", role: { id: "role-1", key: "asset_custodian", name: "Asset Custodian" },
          assignedByUserId: "owner-user", assignedAt: "2026-01-01T00:00:00.000Z",
          revokedByUserId: null, revokedAt: null, revocationReason: null,
          isRevoked: false, isEffective: true,
        }],
      }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({
      message: `Unexpected organization API request: ${request.method()} ${path}`,
    }) });
  });

  await page.goto(origin + "/session-probe.html", { waitUntil: "load" });
  const loginStatus = await page.evaluate(async () => (await fetch("/api/v1/auth/login", {
    method: "POST", credentials: "include", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "session-test@example.test", password: "test-only-password" }),
  })).status);
  assert.equal(loginStatus, 200);
  await selectOrganizationContext(page);

  await page.goto(origin + `/organization/${organizationId}/members`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Members & access" }).waitFor();
  const memberCard = page.locator("article").filter({ hasText: "History Member" });
  await memberCard.getByRole("button", { name: "View membership history" }).click();
  await page.getByRole("heading", { name: "Membership events" }).waitFor();
  await page.getByText("membership reactivated", { exact: true }).waitFor();
  await page.getByText("Access restored after review.", { exact: true }).waitFor();
  await page.getByRole("heading", { name: "Operational role history" }).waitFor();
  await page.getByText("Asset Custodian", { exact: true }).waitFor();
  await page.getByText(/· Effective/).waitFor();
  assert.equal(historyRequested, true);
  process.stdout.write("PASS: organization membership history browser presentation shows lifecycle event reason and effective operational role history.\n");
} finally {
  await context.close();
  await browser.close();
}
