import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { selectOrganizationContext } from "./select-organization-context.mjs";

const origin = "http://app.localhost:3000";
const organizationId = "app-org-1";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
let active = false;
let events = [];

try {
  await page.route("**/api/v1/organizations/app-org-1**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === `/api/v1/organizations/${organizationId}`) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        organization: { id: organizationId, displayName: "App Test Organization", category: "company", city: "Nairobi", county: "Nairobi", status: "active" },
        membership: { id: "membership-1", status: "active", joinedAt: "2026-01-01T00:00:00.000Z" },
        roles: [{ key: "organization_owner", name: "Organization Owner" }], governancePosition: "founding_owner",
        permissions: ["organization.marketplace.participation.manage"],
      }) });
    }
    if (path.endsWith("/marketplace/participation")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        organizationId, marketplace: { active, grantedAt: active ? "2026-11-29T10:00:00.000Z" : null, revokedAt: null, revocationReason: null },
        entitlementHistory: [], representatives: [], consentHistory: events,
        consentVersion: "2026-11-28", acknowledgementText: "The organisation chooses to participate in AssetPass Marketplace.",
      }) });
    }
    if (path.endsWith("/members")) return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    if (path.endsWith("/governance/succession/mine")) return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    if (path.endsWith("/application-entitlements/marketplace/opt-in") && request.method() === "POST") {
      assert.ok(request.headers()["x-csrf-token"], "opt-in must include CSRF protection");
      const body = request.postDataJSON();
      assert.equal(body.acknowledgementAccepted, true);
      assert.equal(body.consentVersion, "2026-11-28");
      active = true;
      events = [...events, { id: String(events.length + 1), action: "opted_in", sourceApplication: "assetpass_app", authorityRoleKey: "founding_owner", consentVersion: "2026-11-28", acknowledgementAccepted: true, acknowledgementText: "The organisation chooses to participate in AssetPass Marketplace.", reason: null, recordedAt: new Date().toISOString(), actorName: "App Test Owner", actorEmail: "session-test@example.test" }];
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ active: true, grantedAt: new Date().toISOString() }) });
    }
    if (path.endsWith("/application-entitlements/marketplace/revoke") && request.method() === "POST") {
      assert.ok(request.headers()["x-csrf-token"], "opt-out must include CSRF protection");
      assert.ok(request.postDataJSON().reason?.trim());
      active = false;
      events = [...events, { id: String(events.length + 1), action: "opted_out", sourceApplication: "assetpass_app", authorityRoleKey: "founding_owner", consentVersion: null, acknowledgementAccepted: false, acknowledgementText: null, reason: "Organization withdrew participation.", recordedAt: new Date().toISOString(), actorName: "App Test Owner", actorEmail: "session-test@example.test" }];
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ active: false, revoked: true }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "Unexpected organization API request." }) });
  });

  await page.goto(origin + "/session-probe.html", { waitUntil: "load" });
  const loginStatus = await page.evaluate(async () => (await fetch("/api/v1/auth/login", {
    method: "POST", credentials: "include", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "session-test@example.test", password: "test-only-password" }),
  })).status);
  assert.equal(loginStatus, 200);
  await selectOrganizationContext(page);

  await page.goto(origin + `/organization/${organizationId}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Marketplace participation" }).waitFor();
  await page.getByLabel(/I am authorised to make this participation decision/).check();
  await page.getByRole("button", { name: "Enable organisation Marketplace participation" }).click();
  await page.getByRole("status").filter({ hasText: "Organisation Marketplace participation is now active." }).waitFor();
  await page.getByText("Marketplace active", { exact: true }).waitFor();

  const acceptOptOutDialogs = async (dialog) => {
    if (dialog.type() === "prompt") await dialog.accept("Organization withdrew participation.");
    else await dialog.accept();
  };
  page.on("dialog", acceptOptOutDialogs);
  await page.getByRole("button", { name: "Turn off Marketplace participation" }).click();
  await page.getByRole("status").filter({ hasText: "Organisation Marketplace participation was turned off" }).waitFor();
  await page.getByText("Not participating", { exact: true }).waitFor();
  page.off("dialog", acceptOptOutDialogs);

  await page.getByLabel(/I am authorised to make this participation decision/).check();
  await page.getByRole("button", { name: "Enable organisation Marketplace participation" }).click();
  await page.getByRole("status").filter({ hasText: "Organisation Marketplace participation is now active." }).waitFor();
  assert.equal(events.filter((event) => event.action === "opted_in").length, 2);
  assert.equal(events.filter((event) => event.action === "opted_out").length, 1);
  process.stdout.write("PASS: organisation Marketplace opt-in, CSRF-protected opt-out with reason, and re-opt-in consent history browser journey.\n");
} finally {
  await context.close();
  await browser.close();
}
