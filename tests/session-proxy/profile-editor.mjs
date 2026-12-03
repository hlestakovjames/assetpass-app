import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const accountCenterOrigin = "https://account.assetpass.nexushubgroup.co.ke";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

try {
  await page.route(accountCenterOrigin + "/**", async (route) => route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<!doctype html><title>Account Center route target</title><main>Account Center</main>",
  }));

  for (const legacyPath of ["/account/profile", "/account/security"]) {
    await page.goto(origin + legacyPath, { waitUntil: "domcontentloaded" });
    assert.equal(page.url(), accountCenterOrigin + "/", `${legacyPath} must redirect to the standalone Account Center`);
    await page.getByText("Account Center", { exact: true }).waitFor();
  }

  process.stdout.write("PASS: legacy central profile and security routes redirect to the standalone Account Center.\\n");
} finally {
  await context.close();
  await browser.close();
}
