import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
const assetRequests = [];
const navigationConfig = readFileSync(new URL("../../src/config/workspace-navigation.ts", import.meta.url), "utf8");
assert.equal((navigationConfig.match(/item\("my-account", "My Account"/g) ?? []).length, 3, "all three App workspaces must link to the central Account Center");
page.on("request", (request) => {
  if (/\/api\/v1\/(assets|individual\/assets)/.test(request.url())) assetRequests.push(request.url());
});

try {
  await page.goto(origin + "/session-probe.html", { waitUntil: "load" });
  const login = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "individual-workspace-test@example.test", password: "test-only-password" }),
    });
    return { status: response.status };
  });
  assert.equal(login.status, 200, "individual workspace fixture login must succeed");

  await page.goto(origin + "/individual/overview", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Your personal AssetPass" }).waitFor();
  await page.getByText("My assets", { exact: true }).waitFor();
  const myAccountLink = page.getByRole("link", { name: "My Account" });
  await myAccountLink.waitFor();
  assert.equal(await myAccountLink.getAttribute("href"), "https://account.assetpass.nexushubgroup.co.ke/");

  await page.goto(origin + "/individual/assets", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "My assets" }).waitFor();
  await page.getByText("Integration pending", { exact: true }).waitFor();
  assert.equal(assetRequests.length, 0, "pending asset destinations must not request unimplemented asset APIs");

  await page.evaluate(async () => {
    const csrfResponse = await fetch("/api/v1/auth/csrf", { credentials: "include" });
    const { csrfToken } = await csrfResponse.json();
    await fetch("/api/v1/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "x-csrf-token": csrfToken },
    });
  });

  process.stdout.write("PASS: Individual workspace navigation is available and reserved asset routes render honest pending shells without speculative API calls.\n");
} finally {
  await context.close();
  await browser.close();
}
