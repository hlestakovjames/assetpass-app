import assert from "node:assert/strict";

export async function selectOrganizationContext(page, organizationId = "app-org-1") {
  await page.goto(new URL("/account", page.url()).toString(), { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Your account and workspaces" }).waitFor();
  await page.getByRole("button", { name: "Open workspace" }).first().click();
  await page.waitForURL((url) => url.pathname === `/organization/${organizationId}`, { timeout: 15000 });
  assert.equal(new URL(page.url()).pathname, `/organization/${organizationId}`);
}
