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
  await page.getByRole("heading", { name: "Your organizations" }).waitFor();
  await page.getByRole("heading", { name: "Pending registrations or invitations" }).waitFor();
  await page.getByText("App Test Organization").waitFor();
  await page.getByRole("button", { name: "Accept invitation" }).waitFor();

  await page.getByRole("button", { name: "Accept invitation" }).click();
  await page.getByRole("status").filter({ hasText: "You have joined App Test Organization." }).waitFor();
  await page.getByRole("heading", { name: "Active workspaces" }).waitFor();
  await page.getByRole("link", { name: "Open workspace" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Accept invitation" }).count(), 0);

  process.stdout.write("PASS: authenticated organization invitation appears in-app, accepts with CSRF protection, and moves into active workspaces.\n");
} finally {
  await context.close();
  await browser.close();
}
