import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { selectOrganizationContext } from "./select-organization-context.mjs";

const origin = "http://app.localhost:3000";
const organizationId = "app-org-1";
const userId = "22222222-2222-4222-8222-222222222222";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
let representatives = [];
let grantRequest = null;
let revokeRequest = null;

const participation = () => ({
  organizationId,
  marketplace: { active: true, grantedAt: "2026-11-29T10:00:00.000Z", revokedAt: null, revocationReason: null },
  entitlementHistory: [],
  representatives,
  consentHistory: [],
  consentVersion: "2026-11-28",
  acknowledgementText: "The organisation chooses to participate in AssetPass Marketplace.",
});
const members = [{
  id: "membership-1", status: "active", joinedAt: "2026-01-01T00:00:00.000Z",
  user: { id: userId, fullName: "Representative User", email: "representative@example.test", status: "active" },
  roles: [{ key: "organization_member", name: "Organization Member" }],
}];

try {
  await page.route("**/api/v1/organizations/app-org-1**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (path === `/api/v1/organizations/${organizationId}` && method === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        organization: { id: organizationId, displayName: "App Test Organization", category: "company", city: "Nairobi", county: "Nairobi", status: "active" },
        membership: { id: "membership-1", status: "active", joinedAt: "2026-01-01T00:00:00.000Z" },
        roles: [{ key: "organization_owner", name: "Organization Owner" }],
        governancePosition: "founding_owner",
        permissions: ["organization.marketplace.participation.manage"],
      }) });
    }
    if (path.endsWith("/marketplace/participation") && method === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(participation()) });
    }
    if (path.endsWith("/members") && method === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(members) });
    }
    if (path.endsWith("/governance/succession/mine") && method === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    }
    if (path.endsWith("/marketplace/representatives") && method === "POST") {
      assert.ok(request.headers()["x-csrf-token"], "representative grant must include CSRF protection");
      grantRequest = request.postDataJSON();
      assert.equal(grantRequest.userId, userId);
      assert.equal(grantRequest.authorityBasis, "organization_owner_approval");
      const grant = {
        id: "representative-grant-1", userId, fullName: "Representative User",
        email: "representative@example.test", authorityBasis: grantRequest.authorityBasis,
        authorityReference: null, effectiveAt: new Date().toISOString(), expiresAt: null,
        revokedAt: null, revocationReason: null, grantedByName: "App Test Owner",
        membershipStatus: "active", accountStatus: "active", approvalStatus: "approved",
        expired: false, scheduled: false, currentlyEffective: true,
      };
      representatives = [...representatives, grant];
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({
        id: grant.id, organizationId, userId, effectiveAt: grant.effectiveAt, expiresAt: null,
      }) });
    }
    const revokeMatch = path.match(/\/marketplace\/representatives\/([^/]+)\/revoke$/);
    if (revokeMatch && method === "POST") {
      assert.ok(request.headers()["x-csrf-token"], "representative revocation must include CSRF protection");
      revokeRequest = request.postDataJSON();
      assert.ok(revokeRequest.reason?.trim(), "revocation must carry a reason");
      representatives = representatives.map((grant) => grant.id === revokeMatch[1] ? {
        ...grant, revokedAt: new Date().toISOString(), revocationReason: revokeRequest.reason,
        currentlyEffective: false,
      } : grant);
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        id: revokeMatch[1], revoked: true,
      }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({
      message: `Unexpected organization API request: ${method} ${path}`,
    }) });
  });

  await page.goto(origin + "/login", { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Sign in" }).waitFor();
  await page.getByLabel("Email address", { exact: true }).fill("session-test@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  await page.getByRole("button", { name: "Sign in to AssetPass" }).click();
  await page.waitForURL((url) => url.pathname !== "/login", { timeout: 15000 });
  await selectOrganizationContext(page);

  await page.goto(origin + `/organization/${organizationId}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Authorised Marketplace representatives" }).waitFor();
  await page.getByLabel("Active organisation member").selectOption(userId);
  await page.getByRole("button", { name: "Grant representative authority" }).click();
  await page.getByRole("status").filter({ hasText: "Marketplace representation authority was recorded." }).waitFor();
  const grantCard = page.locator("article").filter({ hasText: "Representative User" });
  await grantCard.getByText("Active", { exact: true }).waitFor();

  page.once("dialog", async (dialog) => {
    assert.equal(dialog.type(), "prompt");
    await dialog.accept("The organisation has withdrawn this representative's authority.");
  });
  await grantCard.getByRole("button", { name: "Revoke" }).click();
  await page.getByRole("status").filter({ hasText: "Marketplace representative authority was revoked." }).waitFor();
  await grantCard.getByText("Revoked", { exact: true }).waitFor();
  assert.equal(grantRequest.userId, userId);
  assert.equal(revokeRequest.reason, "The organisation has withdrawn this representative's authority.");
  process.stdout.write("PASS: Marketplace representative grant and reasoned CSRF-protected revocation browser journey.\n");
} finally {
  await context.close();
  await browser.close();
}
