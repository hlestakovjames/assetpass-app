import assert from "node:assert/strict";
import { request } from "@playwright/test";

const accountCenterOrigin = "https://account.assetpass.nexushubgroup.co.ke";
const api = await request.newContext();

try {
  for (const legacyPath of ["/account/profile", "/account/security"]) {
    const response = await api.get("http://127.0.0.1:3000" + legacyPath, {
      maxRedirects: 0,
    });
    assert.equal(response.status(), 307, `${legacyPath} must issue a temporary redirect`);
    assert.equal(
      response.headers().location,
      accountCenterOrigin + "/",
      `${legacyPath} must redirect to the standalone Account Center without requiring DNS`,
    );
  }

  process.stdout.write("PASS: legacy central profile and security routes issue redirects to the standalone Account Center.\\n");
} finally {
  await api.dispose();
}
