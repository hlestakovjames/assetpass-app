import assert from "node:assert/strict";

export async function selectOrganizationContext(page, organizationId = "app-org-1") {
  if (new URL(page.url()).pathname === "/session-probe.html") {
    await page.goto(new URL("/account", page.url()).toString(), { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Your account and workspaces" }).waitFor();
  }

  const result = await page.evaluate(async (id) => {
    const csrfResponse = await fetch("/api/v1/auth/csrf", { credentials: "include" });
    const csrfPayload = await csrfResponse.json();
    const response = await fetch("/api/v1/workspaces/context/select", {
      method: "POST",
      credentials: "include",
      headers: {
        "content-type": "application/json",
        "x-csrf-token": csrfPayload.csrfToken,
      },
      body: JSON.stringify({ contextType: "organization", contextId: id }),
    });
    return { status: response.status, body: await response.json() };
  }, organizationId);

  assert.equal(
    result.status,
    200,
    result.body?.message ?? "Organization context selection must succeed before opening a detail route.",
  );
}
