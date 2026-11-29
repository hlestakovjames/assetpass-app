import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";

const appPort = 3104;
const upstreamPort = 3105;
let lastRequest;
const upstream = createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  lastRequest = {
    method: request.method,
    url: request.url,
    origin: request.headers.origin,
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    csrf: request.headers["x-csrf-token"],
    body: Buffer.concat(chunks).toString("utf8"),
  };
  response.statusCode = 200;
  response.setHeader("content-type", "application/json");
  response.setHeader("set-cookie", [
    "assetpass_refresh=refresh-test; HttpOnly; Path=/api/v1/auth; SameSite=Lax",
    "assetpass_csrf=csrf-test; Path=/; SameSite=Lax",
  ]);
  response.end(JSON.stringify({ ok: true, received: lastRequest }));
});

let app;
let output = "";
const origin = `http://127.0.0.1:${appPort}`;

async function waitForApp() {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (app.exitCode !== null) throw new Error(`AssetPass App dev server exited early.\n${output}`);
    try {
      const response = await fetch(`${origin}/api/v1/health/ready`);
      if (response.status === 200 || response.status === 502) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`AssetPass App dev server did not become ready.\n${output}`);
}

try {
  await new Promise((resolve, reject) => {
    upstream.once("error", reject);
    upstream.listen(upstreamPort, "127.0.0.1", resolve);
  });

  app = spawn("npm", ["run", "dev", "--", "--hostname", "127.0.0.1", "--port", String(appPort)], {
    env: {
      ...process.env,
      NODE_ENV: "development",
      ASSET_PASS_PUBLIC_ORIGIN: origin,
      ASSET_PASS_BACKEND_ORIGIN: `http://127.0.0.1:${upstreamPort}`,
    },
    stdio: ["ignore", "pipe", "pipe"],
    detached: process.platform !== "win32",
  });
  app.stdout.on("data", (chunk) => { output += chunk.toString(); });
  app.stderr.on("data", (chunk) => { output += chunk.toString(); });
  await waitForApp();

  const getResponse = await fetch(`${origin}/api/v1/health/ready`, {
    headers: { cookie: "assetpass_csrf=csrf-test", authorization: "Bearer access-test" },
  });
  assert.equal(getResponse.status, 200);
  const getPayload = await getResponse.json();
  assert.equal(getPayload.received.method, "GET");
  assert.equal(getPayload.received.url, "/api/v1/health/ready");
  assert.equal(getPayload.received.origin, origin);
  assert.equal(getPayload.received.cookie, "assetpass_csrf=csrf-test");
  assert.equal(getPayload.received.authorization, "Bearer access-test");

  const cookies = getResponse.headers.getSetCookie?.() ?? [];
  assert.equal(cookies.length, 2, "Both independent backend cookies must survive the BFF response.");

  const postResponse = await fetch(`${origin}/api/v1/auth/refresh`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      cookie: "assetpass_refresh=refresh-test; assetpass_csrf=csrf-test",
      "x-csrf-token": "csrf-test",
    },
    body: JSON.stringify({ action: "refresh" }),
  });
  assert.equal(postResponse.status, 200);
  assert.equal(lastRequest.method, "POST");
  assert.equal(lastRequest.url, "/api/v1/auth/refresh");
  assert.equal(lastRequest.csrf, "csrf-test");
  assert.equal(lastRequest.body, JSON.stringify({ action: "refresh" }));

  const badOrigin = await fetch(`${origin}/api/v1/health/ready`, {
    headers: { origin: "https://attacker.example" },
  });
  assert.equal(badOrigin.status, 403, "Untrusted Origin must be rejected before proxying.");

  const badHostStatus = await new Promise((resolve, reject) => {
    const request = httpRequest({
      hostname: "127.0.0.1",
      port: appPort,
      path: "/api/v1/health/ready",
      method: "GET",
      headers: { host: "attacker.example" },
    }, (response) => {
      response.resume();
      response.once("end", () => resolve(response.statusCode));
    });
    request.once("error", reject);
    request.end();
  });
  assert.equal(badHostStatus, 403, "A raw request with a mismatched Host must be rejected before proxying.");

  const tooLarge = await fetch(`${origin}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: Buffer.alloc(1_048_577, 1),
  });
  assert.equal(tooLarge.status, 413, "Bodies above the one-megabyte limit must be rejected.");

  console.log("PASS: AssetPass App BFF forwards authenticated requests and CSRF headers to the configured backend.");
  console.log("PASS: independent refresh/CSRF cookies are preserved.");
  console.log("PASS: untrusted Origin and Host values are rejected.");
  console.log("PASS: oversized request bodies are rejected before forwarding.");
} finally {
  if (app && app.exitCode === null) {
    if (process.platform === "win32") app.kill("SIGTERM");
    else {
      try { process.kill(-app.pid, "SIGTERM"); } catch {}
    }
    await new Promise((resolve) => {
      app.once("exit", resolve);
      setTimeout(resolve, 5_000);
    });
  }
  await new Promise((resolve) => {
    upstream.close(resolve);
    upstream.closeAllConnections();
  });
}
