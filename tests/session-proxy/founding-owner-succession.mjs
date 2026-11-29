import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
page.on("pageerror", (error) => process.stderr.write("BROWSER PAGE ERROR: " + error.stack + "\\n"));
page.on("console", (message) => { if (message.type() === "error") process.stderr.write("BROWSER CONSOLE ERROR: " + message.text() + "\\n"); });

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

  await page.goto(origin + "/organization/app-org-1", { waitUntil: "domcontentloaded" });
  try {
    await page.getByRole("heading", { name: "App Test Organization" }).waitFor({ timeout: 10000 });
    await page.getByRole("heading", {
      name: "Governance appointment awaiting your acceptance",
    }).waitFor({ timeout: 10000 });
  } catch (error) {
    process.stderr.write("WORKSPACE PAGE TEXT: " + await page.locator("body").innerText() + "\\n");
    throw error;
  }
  await page.getByText("Planned governance transition with independent review.").waitFor();

  await page.getByRole("button", { name: "Accept appointment" }).click();
  await page.getByRole("status").getByText("You accepted the Founding Owner appointment.").waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Accept appointment" }).count(),
    0,
    "accepted Founding Owner invitation must disappear from the successor inbox",
  );

  process.stdout.write("PASS: an existing organization member discovers a pending Founding Owner appointment in-app, accepts it through the CSRF-protected endpoint, and the invitation disappears after acceptance.\n");
} finally {
  await context.close();
  await browser.close();
}
