import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

async function login(email) {
  return page.evaluate(async (address) => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: address, password: "test-only-password" }),
    });
    return { status: response.status, body: await response.json() };
  }, email);
}

try {
  await page.goto(origin + "/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email address", { exact: true }).fill("marketplace-admin-management@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  const loginResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/auth/login") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in to AssetPass" }).click();
  const loginPayload = await (await loginResponse).json();
  assert.equal(typeof loginPayload.accessToken, "string", "isolated Global Administrator login must return an access token");
  await page.waitForURL((url) => url.pathname !== "/login", { timeout: 15000 });

  await page.goto(origin + "/platform/roles-permissions", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Roles & permissions" }).waitFor();
  await page.getByRole("heading", { name: "Marketplace Administrator appointments" }).waitFor();

  await page.getByLabel("Eligible account").selectOption("marketplace-admin-candidate-1");
  await page.getByLabel("Reason for appointment").fill("Test appointment for Marketplace administration.");
  await page.getByRole("button", { name: "Appoint Marketplace Administrator" }).click();
  await page.getByText("Marketplace Administrator appointed and audited.").waitFor();

  const candidateCard = page.getByRole("button", { name: /Marketplace Administration Test Candidate/ });
  await candidateCard.waitFor();
  await page.getByText("Review Marketplace listings", { exact: true }).click();
  await page.getByLabel("Reason for permission change").fill("Expand test appointment to listing review.");
  await page.getByRole("button", { name: "Save Marketplace permissions" }).click();
  await page.getByText("Marketplace permissions updated and audited.").waitFor();

  page.on("dialog", (dialog) => dialog.accept());
  await page.getByLabel("Reason for revocation").fill("End the test appointment.");
  await page.getByRole("button", { name: "Revoke Marketplace Administrator" }).click();
  await page.getByText("Marketplace Administrator appointment revoked.").waitFor();
  await page.getByText("No Marketplace Administrator appointments have been made.").waitFor();

  const csrf = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/csrf", { credentials: "include" });
    return (await response.json()).csrfToken;
  });
  const accessToken = loginPayload.accessToken;
  const missingCsrf = await page.evaluate(async (token) => {
    const response = await fetch("/api/v1/platform/marketplace-administrators", {
      method: "POST", credentials: "include",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ userId: "marketplace-admin-candidate-1", permissionKeys: ["marketplace.overview.view"], reason: "Missing CSRF test" }),
    });
    return response.status;
  }, accessToken);
  assert.equal(missingCsrf, 403, "mutating appointment API must reject a request without CSRF");

  const invalidScope = await page.evaluate(async ({ token, csrfToken }) => {
    const response = await fetch("/api/v1/platform/marketplace-administrators", {
      method: "POST", credentials: "include",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}`, "x-csrf-token": csrfToken },
      body: JSON.stringify({ userId: "marketplace-admin-candidate-1", permissionKeys: ["platform.overview.view"], reason: "Invalid scope test" }),
    });
    return response.status;
  }, { token: accessToken, csrfToken: csrf });
  assert.equal(invalidScope, 400, "Marketplace appointment API must reject platform-scoped permissions");

  const ordinaryLogin = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST", credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "ordinary-session-test@example.test", password: "test-only-password" }),
    });
    return response.json();
  });
  const unauthorized = await page.evaluate(async (token) => {
    const response = await fetch("/api/v1/platform/marketplace-administrators", {
      credentials: "include", headers: { authorization: `Bearer ${token}` },
    });
    return response.status;
  }, ordinaryLogin.accessToken);
  assert.equal(unauthorized, 403, "non-Global-Administrator must not access Marketplace Administrator management");

  process.stdout.write("PASS: Global Administrator can appoint, replace Marketplace permissions and revoke; API rejects missing CSRF, non-Marketplace permission scope and non-Global-Administrator access.\n");
} finally {
  await context.close();
  await browser.close();
}
