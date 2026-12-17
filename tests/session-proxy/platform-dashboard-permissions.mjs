import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
const platformApiRequests = [];
page.on("request", (request) => {
  if (request.url().includes("/api/v1/platform/")) platformApiRequests.push(request.url());
});

try {
  await page.goto(origin + "/session-probe.html", { waitUntil: "load" });
  const login = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "delegated-platform-test@example.test", password: "test-only-password" }),
    });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(login.status, 200, "delegated platform test account login must succeed");

  await page.goto(origin + "/platform/overview", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Platform overview" }).waitFor();
  await page.getByRole("link", { name: "Overview" }).waitFor();
  assert.equal(
    await page.getByRole("link", { name: "Users" }).count(),
    0,
    "platform navigation must hide implemented modules outside the backend-resolved permission set",
  );
  await page.locator("main > aside").getByText("Global asset analytics", { exact: true }).waitFor();

  await page.goto(origin + "/platform/asset-analytics", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Global asset analytics" }).first().waitFor();
  await page.getByText("Integration pending", { exact: true }).waitFor();
  assert.equal(
    platformApiRequests.some((url) => url.endsWith("/api/v1/platform/asset-analytics")),
    false,
    "reserved platform destinations must not issue speculative API requests",
  );

  await page.goto(origin + "/platform/users", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "This module is not available" }).waitFor();
  assert.equal(
    platformApiRequests.some((url) => url.endsWith("/api/v1/platform/users")),
    false,
    "unauthorized child page must not mount or request the private user directory",
  );

  await page.goto(origin + "/platform/security", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Sensitive access requests" }).first().waitFor();
  await page.getByText("Integration pending", { exact: true }).waitFor();
  assert.equal(await page.getByText("Demo environment").count(), 0, "reserved module route must not render the legacy demo console");

  await page.goto(origin + "/platform/not-a-real-module", { waitUntil: "domcontentloaded" });
  await page.getByText("This page could not be found.", { exact: false }).waitFor();

  await page.goto(origin + "/platform/overview", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Platform overview" }).waitFor();

  process.stdout.write("PASS: delegated platform access is permission-scoped on direct routes; unauthorized child data requests are blocked; unimplemented slugs do not fall through to the demo console.\n");
} finally {
  await context.close();
  await browser.close();
}
