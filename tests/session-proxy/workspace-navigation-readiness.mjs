import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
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
  await page.getByRole("navigation", { name: "individual workspace navigation" }).getByText("My assets", { exact: true }).waitFor();
  const myAccountLink = page.getByRole("link", { name: "My Account" });
  await myAccountLink.waitFor();
  assert.equal(await myAccountLink.getAttribute("href"), "https://account.assetpass.nexushubgroup.co.ke/");

  const drawerButton = page.getByRole("button", { name: "Open Individual workspace navigation" });
  const tabletNavigation = page.locator("div[aria-label='Individual workspace navigation']");
  const desktopSidebar = page.locator("main > div > aside");
  const viewportCases = [
    { name: "narrow phone", width: 320, height: 640, drawer: true, tablet: false, desktop: false },
    { name: "phone", width: 390, height: 844, drawer: true, tablet: false, desktop: false },
    { name: "tablet portrait", width: 768, height: 1024, drawer: true, tablet: true, desktop: false },
    { name: "tablet landscape", width: 1024, height: 768, drawer: true, tablet: true, desktop: false },
    { name: "desktop", width: 1440, height: 900, drawer: false, tablet: false, desktop: true },
  ];

  mkdirSync("artifacts/individual-workspace", { recursive: true });
  for (const viewport of viewportCases) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForTimeout(100);
    assert.equal(await drawerButton.isVisible(), viewport.drawer, `${viewport.name}: drawer visibility`);
    assert.equal(await tabletNavigation.isVisible(), viewport.tablet, `${viewport.name}: tablet navigation visibility`);
    assert.equal(await desktopSidebar.isVisible(), viewport.desktop, `${viewport.name}: desktop sidebar visibility`);
    const hasHorizontalPageOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(hasHorizontalPageOverflow, false, `${viewport.name}: page must not overflow horizontally`);
    await page.screenshot({ path: `artifacts/individual-workspace/${viewport.width}x${viewport.height}.png`, fullPage: true });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await drawerButton.click();
  const mobileNavigation = page.locator("#individual-workspace-mobile-navigation");
  assert.equal(await mobileNavigation.isVisible(), true, "phone drawer must open and expose its navigation");
  assert.equal(await mobileNavigation.getAttribute("role"), "dialog", "phone drawer must expose dialog semantics");
  await page.keyboard.press("Shift+Tab");
  assert.equal(
    await mobileNavigation.evaluate((element) => element.contains(document.activeElement)),
    true,
    "keyboard focus must remain inside the open drawer",
  );
  await page.keyboard.press("Escape");
  assert.equal(await mobileNavigation.count(), 0, "Escape must close the phone drawer");
  assert.equal(
    await drawerButton.evaluate((element) => element === document.activeElement),
    true,
    "closing the drawer must restore focus to its trigger",
  );

  await drawerButton.click();
  await mobileNavigation.getByRole("button", { name: "Close navigation" }).click();
  assert.equal(await mobileNavigation.count(), 0, "the explicit close button must close the phone drawer");
  assert.equal(
    await drawerButton.evaluate((element) => element === document.activeElement),
    true,
    "the explicit close button must restore focus to its trigger",
  );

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

  process.stdout.write("PASS: Individual workspace phone, tablet portrait, tablet landscape and desktop layouts render their intended navigation patterns without horizontal page overflow; drawer and pending asset-route checks pass.\n");
} finally {
  await context.close();
  await browser.close();
}
