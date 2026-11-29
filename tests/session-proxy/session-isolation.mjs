import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const appOrigin = "http://app.localhost:3000";
const marketplaceOrigin = "http://marketplace.localhost:3002";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();

async function login(page, origin) {
  // Use a static same-origin document so AuthProvider does not race the
  // explicit session operations with its automatic restoreSession() call.
  await page.goto(`${origin}/session-probe.html`, { waitUntil: "load" });
  const response = await page.evaluate(async () => {
    const result = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "session-test@example.test", password: "not-used-by-mock" }),
    });
    return { status: result.status, body: await result.json() };
  });
  assert.equal(response.status, 200, `login failed for ${origin}: ${JSON.stringify(response.body)}`);
  return response.body.accessToken;
}

async function loadIdentity(page, accessToken) {
  const result = await page.evaluate(async (token) => {
    const response = await fetch("/api/v1/auth/me", {
      credentials: "include",
      headers: { authorization: "Bearer " + token },
    });
    return { status: response.status, body: await response.json() };
  }, accessToken);
  assert.equal(result.status, 200, `identity lookup failed: ${JSON.stringify(result.body)}`);
  return result.body;
}

async function csrfToken(page) {
  return page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/csrf", { credentials: "include" });
    if (!response.ok) throw new Error(`CSRF bootstrap failed: ${response.status}`);
    return (await response.json()).csrfToken;
  });
}

async function refresh(page) {
  const csrf = await csrfToken(page);
  const response = await page.evaluate(async (token) => {
    const result = await fetch("/api/v1/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: { "X-CSRF-Token": token },
    });
    return { status: result.status, body: result.status === 204 ? null : await result.json() };
  }, csrf);
  assert.equal(response.status, 200, `refresh failed: ${JSON.stringify(response.body)}`);
  return response.body.accessToken;
}

async function logout(page) {
  const csrf = await csrfToken(page);
  const response = await page.evaluate(async (token) => {
    const result = await fetch("/api/v1/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "X-CSRF-Token": token },
    });
    return result.status;
  }, csrf);
  assert.equal(response, 204);
}

try {
  const appPage = await context.newPage();
  const appAccessToken = await login(appPage, appOrigin);
  assert.equal(appAccessToken, "app-access-1");
  const appIdentity = await loadIdentity(appPage, appAccessToken);
  assert.equal(appIdentity.id, "shared-session-test-user");
  assert.equal(appIdentity.email, "session-test@example.test");

  const appCookiesAfterLogin = await context.cookies(`${appOrigin}/api/v1/auth/me`);
  const appRefreshCookie = appCookiesAfterLogin.find((cookie) => cookie.name === "assetpass_refresh");
  const appCsrfCookie = appCookiesAfterLogin.find((cookie) => cookie.name === "assetpass_csrf");
  assert.ok(appRefreshCookie, "App refresh cookie was not stored");
  assert.ok(appCsrfCookie, "App CSRF cookie was not stored");
  assert.equal(appRefreshCookie.httpOnly, true);
  assert.equal(appRefreshCookie.path, "/api/v1/auth");
  assert.equal(appRefreshCookie.sameSite, "Lax");
  assert.equal(appRefreshCookie.domain, "app.localhost");
  assert.equal(appCsrfCookie.domain, "app.localhost");

  assert.equal(
    (await context.cookies(`${marketplaceOrigin}/api/v1/auth/me`)).length,
    0,
    "App cookies must not be visible to the Marketplace hostname",
  );

  const marketplacePage = await context.newPage();
  const marketplaceAccessToken = await login(marketplacePage, marketplaceOrigin);
  assert.equal(marketplaceAccessToken, "marketplace-access-1");
  const marketplaceIdentity = await loadIdentity(marketplacePage, marketplaceAccessToken);
  assert.equal(marketplaceIdentity.id, appIdentity.id, "App and Marketplace must resolve to the same backend user identity.");
  assert.equal(marketplaceIdentity.email, appIdentity.email, "App and Marketplace must resolve to the same account email.");

  const marketplaceCookiesAfterLogin = await context.cookies(`${marketplaceOrigin}/api/v1/auth/me`);
  const marketplaceRefreshCookie = marketplaceCookiesAfterLogin.find((cookie) => cookie.name === "assetpass_refresh");
  const marketplaceCsrfCookie = marketplaceCookiesAfterLogin.find((cookie) => cookie.name === "assetpass_csrf");
  assert.ok(marketplaceRefreshCookie, "Marketplace refresh cookie was not stored");
  assert.ok(marketplaceCsrfCookie, "Marketplace CSRF cookie was not stored");
  assert.equal(marketplaceRefreshCookie.domain, "marketplace.localhost");
  assert.equal(marketplaceRefreshCookie.httpOnly, true);
  assert.notEqual(appRefreshCookie.value, marketplaceRefreshCookie.value);

  const appAccessAfterRefresh = await refresh(appPage);
  assert.equal(appAccessAfterRefresh, "app-access-2");
  const appCookiesAfterRefresh = await context.cookies(`${appOrigin}/api/v1/auth/me`);
  const appRefreshAfterRefresh = appCookiesAfterRefresh.find((cookie) => cookie.name === "assetpass_refresh");
  const marketplaceRefreshBeforeRefresh = (await context.cookies(`${marketplaceOrigin}/api/v1/auth/me`))
    .find((cookie) => cookie.name === "assetpass_refresh");
  assert.equal(appRefreshAfterRefresh.value, "app-refresh-2");
  assert.equal(marketplaceRefreshBeforeRefresh.value, "marketplace-refresh-1");

  const invalidAppCsrf = await appPage.evaluate(async () => {
    const response = await fetch("/api/v1/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: { "X-CSRF-Token": "invalid-app-csrf-token" },
    });
    return response.status;
  });
  assert.equal(invalidAppCsrf, 403, "App refresh must reject an invalid CSRF token");
  assert.equal(
    (await context.cookies(`${appOrigin}/api/v1/auth/me`)).find((cookie) => cookie.name === "assetpass_refresh").value,
    "app-refresh-2",
    "A rejected App refresh must not rotate the refresh cookie",
  );

  const marketplaceAccessAfterRefresh = await refresh(marketplacePage);
  assert.equal(marketplaceAccessAfterRefresh, "marketplace-access-2");
  const marketplaceCookiesAfterRefresh = await context.cookies(`${marketplaceOrigin}/api/v1/auth/me`);
  assert.equal(
    marketplaceCookiesAfterRefresh.find((cookie) => cookie.name === "assetpass_refresh").value,
    "marketplace-refresh-2",
  );
  assert.equal(
    (await context.cookies(`${appOrigin}/api/v1/auth/me`))
      .find((cookie) => cookie.name === "assetpass_refresh").value,
    "app-refresh-2",
  );

  const invalidMarketplaceCsrf = await marketplacePage.evaluate(async () => {
    const response = await fetch("/api/v1/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: { "X-CSRF-Token": "invalid-marketplace-csrf-token" },
    });
    return response.status;
  });
  assert.equal(invalidMarketplaceCsrf, 403, "Marketplace refresh must reject an invalid CSRF token");
  assert.equal(
    (await context.cookies(`${marketplaceOrigin}/api/v1/auth/me`)).find((cookie) => cookie.name === "assetpass_refresh").value,
    "marketplace-refresh-2",
    "A rejected Marketplace refresh must not rotate the refresh cookie",
  );

  await logout(appPage);
  assert.equal(
    (await context.cookies(`${appOrigin}/api/v1/auth/me`)).length,
    0,
    "App logout must clear only App-host cookies",
  );
  assert.equal(
    (await context.cookies(`${marketplaceOrigin}/api/v1/auth/me`))
      .find((cookie) => cookie.name === "assetpass_refresh").value,
    "marketplace-refresh-2",
    "App logout must not clear Marketplace session cookies",
  );

  assert.equal(await refresh(marketplacePage), "marketplace-access-3");
  await logout(marketplacePage);
  assert.equal((await context.cookies(`${marketplaceOrigin}/api/v1/auth/me`)).length, 0);

  const hostileOriginResponse = await context.request.post(`${appOrigin}/api/v1/auth/login`, {
    headers: { origin: "https://untrusted.example", "content-type": "application/json" },
    data: { email: "attacker@example.test", password: "not-used-by-mock" },
  });
  assert.equal(hostileOriginResponse.status(), 403, "BFF must reject an untrusted Origin");

  const mismatchedHostResponse = await context.request.get(`${appOrigin}/api/v1/auth/csrf`, {
    headers: { host: "marketplace.localhost:3002", origin: appOrigin },
  });
  assert.equal(mismatchedHostResponse.status(), 403, "App BFF must reject a Host belonging to Marketplace");

  const marketplaceMismatchedHostResponse = await context.request.get(`${marketplaceOrigin}/api/v1/auth/csrf`, {
    headers: { host: "app.localhost:3000", origin: marketplaceOrigin },
  });
  assert.equal(marketplaceMismatchedHostResponse.status(), 403, "Marketplace BFF must reject a Host belonging to App");

  process.stdout.write("PASS: App and Marketplace resolve the same backend identity while maintaining host-isolated, independently refreshable and independently revocable sessions.\n");
} finally {
  await context.close();
  await browser.close();
}
