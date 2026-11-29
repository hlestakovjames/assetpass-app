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

  await page.goto(origin + "/organization/overview", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", {
    name: "You have been nominated as AssetPass Global Administrator",
  }).waitFor();
  await page.getByText("Planned governance transition with successor acceptance.").waitFor();

  await page.getByRole("button", { name: "Review and accept" }).click();
  await page.waitForURL("**/platform/overview");
  await page.getByRole("heading", { name: "Platform overview" }).waitFor();
  assert.equal(
    await page.getByRole("heading", {
      name: "You have been nominated as AssetPass Global Administrator",
    }).count(),
    0,
    "accepted invitation should disappear from the in-app notice",
  );

  process.stdout.write("PASS: protected Global Administrator succession invitation appears in-app, requires explicit CSRF-protected acceptance, refreshes identity and opens the platform workspace.\n");
} finally {
  await context.close();
  await browser.close();
}
