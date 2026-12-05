import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

try {
  await page.goto(origin + "/session-probe.html", { waitUntil: "load" });
  const login = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "session-test@example.test", password: "test-only-password" }),
    });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(login.status, 200, "test account login must succeed");

  // This mock identity becomes Global Administrator after accepting its
  // protected succession invitation, while retaining only platform.overview.view.
  await page.goto(origin + "/organization/overview", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Review and accept" }).click();
  await page.waitForURL("**/platform/overview");

  await page.goto(origin + "/platform/organizations", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Organization management" }).waitFor();
  const approve = page.getByRole("button", { name: "Approve" });
  await approve.waitFor({ state: "visible" });

  const approvalResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/platform/organizations/platform-org-pending-1/status")
      && response.request().method() === "PATCH",
  );
  await approve.click();
  const response = await approvalResponse;
  assert.equal(response.status(), 200, "Global Administrator approval request must succeed");
  const payload = await response.json();
  assert.equal(payload.status, "active", "organization should be returned as active after approval");

  process.stdout.write("PASS: Global Administrator with no explicit organization permission keys can open organization management and submit the CSRF-protected approval action; backend authorization remains authoritative.\n");
} finally {
  await context.close();
  await browser.close();
}
