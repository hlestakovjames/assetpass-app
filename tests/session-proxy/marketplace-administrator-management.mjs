import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
const lifecycleRequests = [];
page.on("request", (request) => {
  if (request.url().includes("/api/v1/platform/marketplace-administrators")) {
    lifecycleRequests.push({ method: request.method(), url: request.url(), body: request.postDataJSON() });
  }
});

try {
  await page.goto(origin + "/session-probe.html", { waitUntil: "load" });
  const login = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "marketplace-admin-management-test@example.test", password: "test-only-password" }),
    });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(login.status, 200, "Global Administrator test identity login must succeed");

  await page.goto(origin + "/platform/roles-permissions", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Roles & permissions" }).waitFor();
  await page.getByRole("heading", { name: "Marketplace Administrator appointments" }).waitFor();
  await page.getByLabel("Eligible account").selectOption("marketplace-admin-candidate-1");
  await page.getByLabel("Reason for appointment").fill("Delegate Marketplace listing review operations.");
  const appointResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/platform/marketplace-administrators") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Appoint Marketplace Administrator" }).click();
  assert.equal((await appointResponse).status(), 201, "appointment must be created");
  await page.getByText("Marketplace Administrator appointed and audited.").waitFor();
  await page.getByRole("button", { name: /Marketplace Test Administrator/ }).waitFor();

  await page.getByLabel("Review listings").last().check();
  await page.getByLabel("Reason for permission change").fill("Add authority to review Marketplace listings.");
  const permissionResponse = page.waitForResponse((response) =>
    response.url().endsWith("/marketplace-admin-appointment-1/permissions") && response.request().method() === "PUT",
  );
  await page.getByRole("button", { name: "Save Marketplace permissions" }).click();
  assert.equal((await permissionResponse).status(), 200, "permission replacement must succeed");
  await page.getByText("Marketplace permissions updated and audited.").waitFor();

  await page.getByLabel("Reason for revocation").fill("End of delegated Marketplace responsibilities.");
  page.on("dialog", (dialog) => dialog.accept());
  const revokeResponse = page.waitForResponse((response) =>
    response.url().endsWith("/marketplace-admin-appointment-1") && response.request().method() === "DELETE",
  );
  await page.getByRole("button", { name: "Revoke Marketplace Administrator" }).click();
  assert.equal((await revokeResponse).status(), 200, "appointment revocation must succeed");
  await page.getByText("Marketplace Administrator appointment revoked.").waitFor();
  await page.getByText("No Marketplace Administrator appointments have been made.").waitFor();

  const csrf = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/csrf", { credentials: "include" });
    return (await response.json()).csrfToken;
  });
  const accessToken = login.body.accessToken;
  const missingCsrf = await page.evaluate(async (token) => {
    const response = await fetch("/api/v1/platform/marketplace-administrators", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({
        userId: "marketplace-admin-candidate-1",
        permissionKeys: ["marketplace.overview.view"],
        reason: "Missing CSRF regression test",
      }),
    });
    return response.status;
  }, accessToken);
  assert.equal(missingCsrf, 403, "Marketplace Administrator mutations must reject missing CSRF");

  const invalidScope = await page.evaluate(async ({ token, csrfToken }) => {
    const response = await fetch("/api/v1/platform/marketplace-administrators", {
      method: "POST",
      credentials: "include",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
        "x-csrf-token": csrfToken,
      },
      body: JSON.stringify({
        userId: "marketplace-admin-candidate-1",
        permissionKeys: ["platform.overview.view"],
        reason: "Invalid permission scope regression test",
      }),
    });
    return response.status;
  }, { token: accessToken, csrfToken: csrf });
  assert.equal(invalidScope, 400, "Marketplace appointments must reject Platform-scoped permissions");

  const ordinaryLogin = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "ordinary-session-test@example.test",
        password: "test-only-password",
      }),
    });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(ordinaryLogin.status, 200, "ordinary test identity login must succeed");
  const nonAdministratorAccess = await page.evaluate(async (token) => {
    const response = await fetch("/api/v1/platform/marketplace-administrators", {
      credentials: "include",
      headers: { authorization: `Bearer ${token}` },
    });
    return response.status;
  }, ordinaryLogin.body.accessToken);
  assert.equal(nonAdministratorAccess, 403, "non-Global-Administrator identities must not access appointment management");


  const lifecycleWrites = lifecycleRequests.filter((request) => ["POST", "PUT", "DELETE"].includes(request.method)).slice(0, 3);
  assert.deepEqual(lifecycleWrites.map((request) => request.method), ["POST", "PUT", "DELETE"], "browser must perform the complete appointment lifecycle");
  assert.equal(lifecycleWrites[0].body.reason, "Delegate Marketplace listing review operations.");
  assert.deepEqual(lifecycleWrites[1].body.permissionKeys.sort(), ["marketplace.listings.review", "marketplace.overview.view"].sort());
  assert.equal(lifecycleWrites[1].body.reason, "Add authority to review Marketplace listings.");
  assert.equal(lifecycleWrites[2].body.reason, "End of delegated Marketplace responsibilities.");

  process.stdout.write("PASS: Global Administrator appoints a Marketplace-only administrator, replaces explicit permissions with an audit reason, and revokes the appointment with a reason.\n");
} finally {
  await context.close();
  await browser.close();
}
