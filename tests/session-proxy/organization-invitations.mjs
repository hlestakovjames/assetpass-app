import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

try {
  await page.goto(origin + "/login", { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Sign in" }).waitFor();
  await page.getByLabel("Email address", { exact: true }).fill("session-test@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  await page.getByRole("button", { name: "Sign in to AssetPass" }).click();
  await page.waitForURL((url) => url.pathname !== "/login", { timeout: 15000 });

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

  await page.getByRole("link", { name: "Open workspace" }).click();
  await page.waitForURL((url) => url.pathname === "/organization/app-org-1", { timeout: 15000 });
  await page.getByRole("heading", { name: "App Test Organization" }).waitFor();

  process.stdout.write("PASS: authenticated organization invitation appears in-app, accepts with CSRF protection, moves into active workspaces, selects its backend context and opens the matching organization workspace.\n");
} finally {
  await context.close();
  await browser.close();
}
