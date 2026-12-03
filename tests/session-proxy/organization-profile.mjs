import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { selectOrganizationContext } from "./select-organization-context.mjs";

const origin = "http://app.localhost:3000";
const organizationId = "app-org-1";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
let profile = {
  id: organizationId, displayName: "Profile Test Organization", category: "company",
  contactEmail: "contact@example.test", contactPhone: null, website: null, description: null,
  countryCode: "KE", county: "Nairobi", city: "Nairobi", physicalAddress: null,
  postalAddress: null, postalCode: null, updatedAt: "2026-11-29T10:00:00.000Z",
};
let patchBody = null;

try {
  await page.route("**/api/v1/organizations/app-org-1**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === `/api/v1/organizations/${organizationId}` && request.method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        organization: { id: organizationId, displayName: profile.displayName, category: profile.category, city: profile.city, county: profile.county, status: "active" },
        membership: { id: "owner-membership", status: "active", joinedAt: "2026-01-01T00:00:00.000Z" },
        roles: [{ key: "asset_manager", name: "Asset Manager" }],
        permissions: ["organization.profile.manage"],
      }) });
    }
    if (path.endsWith("/profile") && request.method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(profile) });
    }
    if (path.endsWith("/profile") && request.method() === "PATCH") {
      assert.ok(request.headers()["x-csrf-token"], "organization profile update must include CSRF protection");
      patchBody = request.postDataJSON();
      profile = { ...profile, ...patchBody, updatedAt: new Date().toISOString() };
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(profile) });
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

  await page.goto(origin + `/organization/${organizationId}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Organization profile" }).waitFor();
  await page.getByRole("button", { name: "Edit profile" }).click();
  await page.getByLabel("Country code (ISO 2-letter)").fill("US");
  await page.getByLabel("County / region").fill("California");
  await page.getByLabel("City").fill("San Francisco");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("status").filter({ hasText: "Organization profile updated." }).waitFor();

  assert.equal(patchBody.countryCode, "US");
  assert.equal(patchBody.county, "California");
  assert.equal(patchBody.city, "San Francisco");
  assert.ok(!Object.hasOwn(patchBody, "registrationNumber"));
  assert.ok(!Object.hasOwn(patchBody, "taxIdentifier"));
  process.stdout.write("PASS: organization profile browser edit saves non-Kenyan country/region/city details through the CSRF-protected ordinary-profile endpoint.\n");
} finally {
  await context.close();
  await browser.close();
}
