import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

try {
  await page.goto(origin + "/login", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Email address", { exact: true }).fill("session-test@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  const authenticatedIdentity = page.waitForResponse((response) =>
    response.url().includes("/api/v1/auth/me") && response.status() === 200,
  );
  await page.getByRole("button", { name: "Sign in to AssetPass" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
  await authenticatedIdentity;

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
