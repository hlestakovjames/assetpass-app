import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://app.localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
let submittedProfile = null;

try {
  await page.route("https://countriesnow.space/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/countries/iso")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ error: false, data: [{ name: "Kenya", Iso2: "KE" }] }) });
    }
    if (url.pathname.endsWith("/countries/states/q")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ error: false, data: { states: [{ name: "Nairobi" }] } }) });
    }
    if (url.pathname.endsWith("/countries/state/cities")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ error: false, data: ["Nairobi"] }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: true, msg: "Unexpected location request." }) });
  });

  page.on("request", (request) => {
    if (request.url().includes("/api/v1/auth/profile") && request.method() === "PATCH") {
      submittedProfile = JSON.parse(request.postData() ?? "{}");
    }
  });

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

  await page.goto(origin + "/account/profile", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Personal profile" }).waitFor();
  const firstName = page.getByLabel("First name *");
  const phone = page.getByLabel("Primary phone number *");
  await firstName.waitFor();
  assert.equal(await firstName.inputValue(), "App");
  await firstName.fill("Jamie");
  await phone.fill("+254700000001");
  await page.getByRole("button", { name: "Save profile" }).click();
  await page.getByRole("status").filter({ hasText: "Your profile has been updated." }).waitFor();

  assert.ok(submittedProfile, "profile PATCH must be sent");
  assert.equal(submittedProfile.firstName, "Jamie");
  assert.equal(submittedProfile.phoneNumber, "+254700000001");
  assert.equal(submittedProfile.countryCode, "KE");
  assert.equal(submittedProfile.countryName, "Kenya");
  assert.equal(await page.getByLabel("First name *").inputValue(), "Jamie");

  const logoutStatus = await page.evaluate(async () => {
    const csrfResponse = await fetch("/api/v1/auth/csrf", { credentials: "include" });
    const { csrfToken } = await csrfResponse.json();
    const response = await fetch("/api/v1/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "x-csrf-token": csrfToken },
    });
    return response.status;
  });
  assert.equal(logoutStatus, 204, "profile browser test must release its mock session before the next journey");
  process.stdout.write("PASS: authenticated individual profile loads, submits with CSRF and displays the successful update state.\\n");
} finally {
  await context.close();
  await browser.close();
}
