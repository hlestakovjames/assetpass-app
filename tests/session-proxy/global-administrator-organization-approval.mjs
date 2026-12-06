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
      body: JSON.stringify({ email: "global-admin-organization-approval@example.test", password: "test-only-password" }),
    });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(login.status, 200, "test account login must succeed");

  // The isolated mock identity is already a Global Administrator and has
  // only platform.overview.view; it does not mutate succession workflow state.

  await page.goto(origin + "/platform/organizations", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Organization management" }).waitFor();
  const evidenceButton = page.getByRole("button", { name: "Evidence" });
  await evidenceButton.waitFor({ state: "visible" });
  await evidenceButton.click();
  await page.getByRole("heading", { name: "Evidence · Global Administrator Approval Test" }).waitFor();
  await page.getByText("representative authority", { exact: true }).waitFor();
  assert.equal(await page.getByText("Not yet accepted").count(), 1, "representative-authority evidence should be pending review");
  assert.equal(await page.getByText("Purpose-bound private evidence access").count(), 0, "Global Administrator must not be routed through a second-person access grant");

  const downloadResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/platform/organizations/platform-org-pending-1/evidence/platform-org-evidence-1/download-url")
      && response.request().method() === "GET",
  );
  await page.getByRole("button", { name: "Secure download" }).click();
  assert.equal((await downloadResponse).status(), 200, "Global Administrator must be able to retrieve the short-lived private evidence download");

  const evidenceDecision = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/platform/organizations/platform-org-pending-1/evidence/platform-org-evidence-1/review")
      && response.request().method() === "PATCH",
  );
  await page.getByRole("button", { name: "Accept" }).click();
  assert.equal((await evidenceDecision).status(), 200, "Global Administrator evidence decision must succeed");
  await page.getByText("Accepted", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Close" }).click();

  const approve = page.getByRole("button", { name: "Approve" });
  await approve.waitFor({ state: "visible" });
  const approvalResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/platform/organizations/platform-org-pending-1/status")
      && response.request().method() === "PATCH",
  );
  await approve.click();
  const response = await approvalResponse;
  assert.equal(response.status(), 200, "Global Administrator approval request must succeed after evidence acceptance");
  const payload = await response.json();
  assert.equal(payload.status, "active", "organization should be returned as active after approval");

  process.stdout.write("PASS: Global Administrator reviews representative-authority evidence, retrieves its short-lived private download, records acceptance, and approves the organisation in one workflow without a second-person access grant.\n");
} finally {
  await context.close();
  await browser.close();
}
