import http from "node:http";

const sessions = {
  app: { csrf: "app-csrf-token-012345678901234567890123456789012345678", refresh: null, generation: 0 },
  marketplace: { csrf: "marketplace-csrf-token-012345678901234567890123456789012345678", refresh: null, generation: 0 },
};

function sendJson(response, status, body, cookies = []) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...(cookies.length ? { "set-cookie": cookies } : {}),
  });
  response.end(JSON.stringify(body));
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => {
    const index = part.indexOf("=");
    return index < 0 ? [part.trim(), ""] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
  }).filter(([key]) => key));
}

function cookieHeaders(session, refreshToken = session.refresh, clear = false) {
  const expiry = clear ? "; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT" : "";
  return [
    `assetpass_refresh=${refreshToken ?? ""}; Path=/api/v1/auth; HttpOnly; SameSite=Lax${expiry}`,
    `assetpass_csrf=${session.csrf}; Path=/api/v1/auth; SameSite=Lax${expiry}`,
  ];
}

const server = http.createServer(async (request, response) => {
  const origin = request.headers.origin;
  const key = origin?.startsWith("http://app.localhost:3000")
    ? "app"
    : origin?.startsWith("http://marketplace.localhost:3002")
      ? "marketplace"
      : null;

  if (!key) return sendJson(response, 403, { message: "Untrusted test origin." });
  const session = sessions[key];
  const url = new URL(request.url ?? "/", "http://127.0.0.1:3001");

  if (url.pathname === "/api/v1/auth/csrf" && request.method === "GET") {
    return sendJson(response, 200, { csrfToken: session.csrf });
  }

  if (url.pathname === "/api/v1/auth/login" && request.method === "POST") {
    session.generation = 1;
    session.refresh = `${key}-refresh-${session.generation}`;
    return sendJson(response, 200, {
      accessToken: `${key}-access-${session.generation}`,
      user: { id: `${key}-user`, fullName: `${key} Test User`, email: `${key}@example.test` },
    }, cookieHeaders(session));
  }

  if (url.pathname === "/api/v1/auth/refresh" && request.method === "POST") {
    const cookies = parseCookies(request.headers.cookie);
    if (cookies.assetpass_refresh !== session.refresh
      || request.headers["x-csrf-token"] !== session.csrf
      || !session.refresh) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    session.generation += 1;
    session.refresh = `${key}-refresh-${session.generation}`;
    return sendJson(response, 200, {
      accessToken: `${key}-access-${session.generation}`,
    }, [cookieHeaders(session)[0]]);
  }

  if (url.pathname === "/api/v1/auth/logout" && request.method === "POST") {
    const cookies = parseCookies(request.headers.cookie);
    if (cookies.assetpass_refresh !== session.refresh
      || request.headers["x-csrf-token"] !== session.csrf
      || !session.refresh) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    session.refresh = null;
    response.writeHead(204, {
      "cache-control": "no-store",
      "set-cookie": cookieHeaders(session, "", true),
    });
    return response.end();
  }

  return sendJson(response, 404, { message: "Unknown test endpoint." });
});

server.listen(3001, "127.0.0.1", () => {
  process.stdout.write("AssetPass mock auth backend listening on 127.0.0.1:3001\n");
});
