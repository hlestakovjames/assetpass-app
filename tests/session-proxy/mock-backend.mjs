import http from "node:http";

const sessions = {
  app: { csrf: "app-csrf-token-012345678901234567890123456789012345678", refresh: null, access: null, accessTokens: new Set(), generation: 0, selectedWorkspace: null, delegatedPlatformTest: false, globalAdminOrganizationApprovalTest: false, individualWorkspaceTest: false, profile: { firstName: "App", middleName: null, lastName: "Test User", phoneNumber: "+254712345678", alternativePhone: null, countryCode: "KE", regionId: null, cityId: null, county: "Nairobi", city: "Nairobi", physicalAddress: null, postalAddress: null, occupation: null, preferredContactMethod: "email", profilePhotoUrl: null } },
  marketplace: { csrf: "marketplace-csrf-token-012345678901234567890123456789012345678", refresh: null, access: null, accessTokens: new Set(), generation: 0, profile: null },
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

function userIdentity(key) {
  const availableWorkspaces = [];
  if (key === "app" && sessions.app.individualWorkspaceTest) {
    availableWorkspaces.push({ type: "individual", id: "app-individual-1", label: "Individual workspace", href: "/individual/overview" });
  }
  if (key === "app" && organizationInvitationStatus === "active") {
    availableWorkspaces.push({
      type: "organization",
      id: "app-org-1",
      label: "App Test Organization",
      href: "/organization/app-org-1",
    });
  }
  if ((successionAccepted || sessions.app.delegatedPlatformTest || sessions.app.globalAdminOrganizationApprovalTest || marketplaceAdministratorManagementTest) && key === "app") {
    availableWorkspaces.unshift({
      type: "platform",
      label: "Platform administration",
      href: "/platform/overview",
    });
  }
  return {
    id: "shared-session-test-user",
    fullName: [sessions.app.profile.firstName, sessions.app.profile.middleName, sessions.app.profile.lastName].filter(Boolean).join(" "),
    email: "session-test@example.test",
    status: "active",
    profile: key === "app" ? sessions.app.profile : null,
    platformRoles: key === "app" && sessions.app.delegatedPlatformTest ? ["Central Platform Administrator"] : key === "app" && (successionAccepted || sessions.app.globalAdminOrganizationApprovalTest || marketplaceAdministratorManagementTest) ? ["Global Administrator"] : [],
    platformPermissions: key === "app" && marketplaceAdministratorManagementTest ? ["platform.overview.view", "platform.roles.read"] : (successionAccepted || sessions.app.delegatedPlatformTest || sessions.app.globalAdminOrganizationApprovalTest) && key === "app" ? ["platform.overview.view"] : [],
    organizations: [],
    availableWorkspaces,
    defaultWorkspace: sessions[key].selectedWorkspace ?? availableWorkspaces[0] ?? null,
    selectedWorkspace: sessions[key].selectedWorkspace ?? (key === "app" && (sessions.app.delegatedPlatformTest || sessions.app.globalAdminOrganizationApprovalTest || marketplaceAdministratorManagementTest) ? availableWorkspaces.find((workspace) => workspace.type === "platform") ?? null : key === "app" && sessions.app.individualWorkspaceTest ? availableWorkspaces.find((workspace) => workspace.type === "individual") ?? null : null),
  };
}
async function readBody(request) { let body = ""; for await (const chunk of request) body += chunk; return body ? JSON.parse(body) : {}; }
function authorized(request, session) {
  const token = request.headers.authorization?.replace(/^Bearer /, "");
  const accepted = session.accessTokens.has(token);
  if (!accepted && request.url?.includes("/organizations/")) {
    console.log(`[mock-auth-denied] path=${request.url} origin=${request.headers.origin ?? "-"} authorization=${request.headers.authorization ?? "-"} accepted=${[...session.accessTokens].join(",")}`);
  }
  return accepted;
}
let organizationInvitationStatus = "pending";
let organizationEvidenceReviewStatus = "pending_review";
let successionInvitationStatus = "approved";
let successionAccepted = false;
let foundingOwnerSuccessionStatus = "pending_acceptance";
let marketplaceAdministratorManagementTest = false;
let marketplaceAdministratorAppointment = null;
let marketplaceAdministratorPermissionKeys = ["marketplace.overview.view"];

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
    const loginBody = await readBody(request);
    session.delegatedPlatformTest = key === "app" && loginBody.email === "delegated-platform-test@example.test";
    session.globalAdminOrganizationApprovalTest = key === "app" && loginBody.email === "global-admin-organization-approval@example.test";
    marketplaceAdministratorManagementTest = key === "app" && loginBody.email === "marketplace-admin-management-test@example.test";
    marketplaceAdministratorAppointment = null;
    marketplaceAdministratorPermissionKeys = ["marketplace.overview.view"];
    session.individualWorkspaceTest = key === "app" && loginBody.email === "individual-workspace-test@example.test";
    session.selectedWorkspace = null;
    session.generation = 1;
    session.refresh = key + "-refresh-" + session.generation;
    session.access = key + "-access-" + session.generation;
    session.accessTokens = new Set([session.access]);
    return sendJson(response, 200, { accessToken: session.access, user: userIdentity(key) }, cookieHeaders(session));
  }

  if (url.pathname === "/api/v1/auth/refresh" && request.method === "POST") {
    const cookies = parseCookies(request.headers.cookie);
    if (cookies.assetpass_refresh !== session.refresh
      || request.headers["x-csrf-token"] !== session.csrf
      || !session.refresh) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    session.generation += 1;
    session.refresh = key + "-refresh-" + session.generation;
    session.access = key + "-access-" + session.generation;
    session.accessTokens.add(session.access);
    return sendJson(response, 200, { accessToken: session.access }, [cookieHeaders(session)[0]]);
  }

  if (url.pathname === "/api/v1/auth/me" && request.method === "GET") {
    if (!authorized(request, session)) return sendJson(response, 401, { message: "Invalid test access token." });
    return sendJson(response, 200, userIdentity(key));
  }
  if (url.pathname === "/api/v1/auth/profile" && request.method === "PATCH") {
    if (!authorized(request, session) || request.headers["x-csrf-token"] !== session.csrf) return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    if (key !== "app") return sendJson(response, 403, { message: "Profile editing is not enabled for this test identity." });
    session.profile = { ...session.profile, ...await readBody(request) };
    return sendJson(response, 200, { message: "Profile updated." });
  }
  if (url.pathname === "/api/v1/auth/logout" && request.method === "POST") {
    const cookies = parseCookies(request.headers.cookie);
    if (cookies.assetpass_refresh !== session.refresh
      || request.headers["x-csrf-token"] !== session.csrf
      || !session.refresh) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    session.refresh = null;
    session.access = null;
    session.accessTokens.clear();
    response.writeHead(204, {
      "cache-control": "no-store",
      "set-cookie": cookieHeaders(session, "", true),
    });
    return response.end();
  }

  if (url.pathname === "/api/v1/platform/organizations" && request.method === "GET") {
    if (key !== "app" || !authorized(request, session)) return sendJson(response, 401, { message: "Invalid test access token." });
    return sendJson(response, 200, [{
      id: "platform-org-pending-1",
      displayName: "Global Administrator Approval Test",
      legalName: "Global Administrator Approval Test Limited",
      category: "company",
      registrationNumber: "TEST-ORG-001",
      contactEmail: "organization@example.test",
      contactPhone: null,
      countryCode: "KE",
      county: "Nairobi",
      city: "Nairobi",
      status: "pending_review",
      createdAt: "2026-12-05T08:00:00.000Z",
      reviewedAt: null,
      decisionNote: null
    }]);
  }

  if (url.pathname === "/api/v1/platform/organizations/platform-org-pending-1/evidence" && request.method === "GET") {
    if (key !== "app" || !authorized(request, session)) return sendJson(response, 401, { message: "Invalid test access token." });
    return sendJson(response, 200, {
      applicationId: "platform-org-application-1",
      requiredEvidenceTypes: ["representative_authority"],
      evidence: [{
        id: "platform-org-evidence-1",
        evidenceType: "representative_authority",
        originalFileName: "representative-authority.pdf",
        contentType: "application/pdf",
        fileSizeBytes: 1024,
        uploadStatus: "uploaded",
        reviewStatus: organizationEvidenceReviewStatus,
        uploadedAt: "2026-12-05T08:05:00.000Z",
        reviewedAt: organizationEvidenceReviewStatus === "accepted" ? "2026-12-05T09:00:00.000Z" : null,
        reviewedByUserId: organizationEvidenceReviewStatus === "accepted" ? "shared-session-test-user" : null,
        reviewerNotes: null
      }]
    });
  }

  if (url.pathname === "/api/v1/platform/organizations/platform-org-pending-1/evidence/platform-org-evidence-1/download-url" && request.method === "GET") {
    if (key !== "app" || !authorized(request, session)) return sendJson(response, 401, { message: "Invalid test access token." });
    return sendJson(response, 200, {
      downloadUrl: "https://storage.example.test/representative-authority.pdf",
      expiresAt: "2026-12-05T09:05:00.000Z"
    });
  }

  if (url.pathname === "/api/v1/platform/organizations/platform-org-pending-1/evidence/platform-org-evidence-1/review" && request.method === "PATCH") {
    if (key !== "app" || !authorized(request, session) || request.headers["x-csrf-token"] !== session.csrf) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    const body = await readBody(request);
    if (body.decision !== "accepted" && body.decision !== "rejected") return sendJson(response, 400, { message: "Expected an evidence decision." });
    if (body.decision === "rejected" && !body.note?.trim()) return sendJson(response, 400, { message: "A rejection reason is required." });
    organizationEvidenceReviewStatus = body.decision;
    return sendJson(response, 200, {
      id: "platform-org-evidence-1",
      evidenceType: "representative_authority",
      originalFileName: "representative-authority.pdf",
      uploadStatus: "uploaded",
      reviewStatus: organizationEvidenceReviewStatus,
      reviewedAt: "2026-12-05T09:00:00.000Z",
      reviewerNotes: body.note ?? null
    });
  }

  if (url.pathname === "/api/v1/platform/organizations/platform-org-pending-1/status" && request.method === "PATCH") {
    if (key !== "app" || !authorized(request, session)
      || request.headers["x-csrf-token"] !== session.csrf) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    const body = await readBody(request);
    if (body.status !== "active") return sendJson(response, 400, { message: "Expected an approval decision." });
    return sendJson(response, 200, {
      id: "platform-org-pending-1",
      displayName: "Global Administrator Approval Test",
      legalName: "Global Administrator Approval Test Limited",
      category: "company",
      registrationNumber: "TEST-ORG-001",
      contactEmail: "organization@example.test",
      contactPhone: null,
      countryCode: "KE",
      county: "Nairobi",
      city: "Nairobi",
      status: "active",
      createdAt: "2026-12-05T08:00:00.000Z",
      reviewedAt: "2026-12-05T09:00:00.000Z",
      decisionNote: null
    });
  }

  if (url.pathname === "/api/v1/platform/governance/succession/invitations" && request.method === "GET") {
    if (!authorized(request, session)) return sendJson(response, 401, { message: "Invalid test access token." });
    if (key !== "app" || successionInvitationStatus !== "approved" || successionAccepted || sessions.app.globalAdminOrganizationApprovalTest) return sendJson(response, 200, []);
    return sendJson(response, 200, [{
      id: "platform-succession-test-1",
      successionType: "routine",
      status: "approved",
      initiatedByUserId: "current-global-administrator",
      outgoingOwnerUserId: "current-global-administrator",
      proposedSuccessorUserId: "shared-session-test-user",
      reason: "Planned governance transition with successor acceptance.",
      initiatedAt: "2026-11-29T08:00:00.000Z",
      approvedAt: "2026-11-29T08:01:00.000Z",
      acceptedAt: null
    }]);
  }

  if (url.pathname === "/api/v1/platform/governance/succession/platform-succession-test-1/accept" && request.method === "POST") {
    if (key !== "app" || !authorized(request, session)
      || request.headers["x-csrf-token"] !== session.csrf) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    if (successionInvitationStatus !== "approved" || successionAccepted) {
      return sendJson(response, 409, { message: "Succession invitation is no longer pending." });
    }
    successionAccepted = true;
    successionInvitationStatus = "completed";
    return sendJson(response, 200, {
      successionId: "platform-succession-test-1",
      status: "completed",
      currentGlobalAdministratorUserId: "shared-session-test-user"
    });
  }

  if (url.pathname === "/api/v1/workspaces/context/select" && request.method === "POST") {
    if (!authorized(request, session)
      || request.headers["x-csrf-token"] !== session.csrf) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    const body = await readBody(request);
    const selected = userIdentity(key).availableWorkspaces.find((workspace) =>
      workspace.type === body.contextType &&
      (workspace.type === "platform" || workspace.id === body.contextId),
    );
    if (!selected) return sendJson(response, 403, { message: "This workspace is not available to the test identity." });
    session.selectedWorkspace = selected;
    return sendJson(response, 200, { selectedWorkspace: selected });
  }

  if (url.pathname === "/api/v1/organizations/mine" && request.method === "GET") {
    if (key !== "app" || !authorized(request, session)) return sendJson(response, 401, { message: "Invalid test access token." });
    return sendJson(response, 200, [{
      membership_id: "app-org-membership-1",
      membership_status: organizationInvitationStatus,
      membership_created_at: "2026-11-28T10:00:00.000Z",
      id: "app-org-1",
      display_name: "App Test Organization",
      category: "company",
      status: "active",
    }]);
  }

  if (url.pathname === "/api/v1/organizations/app-org-1" && request.method === "GET") {
    if (key !== "app") return sendJson(response, 401, { message: "Invalid test access token." });
    return sendJson(response, 200, {
      organization: { id: "app-org-1", displayName: "App Test Organization", category: "company", city: "Nairobi", county: "Nairobi", status: "active" },
      membership: { id: "app-org-membership-1", status: "active", joinedAt: "2026-11-28T10:00:00.000Z" },
      roles: [],
      governancePosition: null,
      permissions: ["organization.overview.read"],
    });
  }

  if (url.pathname === "/api/v1/organizations/app-org-1/departments" && request.method === "GET") {
    if (key !== "app") return sendJson(response, 401, { message: "Invalid test access token." });
    return sendJson(response, 200, []);
  }

  if (url.pathname === "/api/v1/organizations/app-org-1/governance/succession/mine" && request.method === "GET") {
    if (key !== "app") return sendJson(response, 401, { message: "Invalid test access token." });
    if (foundingOwnerSuccessionStatus !== "pending_acceptance") return sendJson(response, 200, []);
    return sendJson(response, 200, [{
      id: "founding-owner-succession-test-1",
      organizationId: "app-org-1",
      successionType: "routine",
      status: "pending_acceptance",
      initiatedByUserId: "current-founding-owner",
      outgoingOwnerUserId: "current-founding-owner",
      proposedSuccessorUserId: "shared-session-test-user",
      approvedByUserId: "independent-asset-manager",
      reason: "Planned governance transition with independent review.",
      initiatedAt: "2026-11-29T08:00:00.000Z",
      approvedAt: "2026-11-29T08:10:00.000Z",
      acceptedAt: null,
    }]);
  }

  if (url.pathname === "/api/v1/organizations/app-org-1/governance/succession/founding-owner-succession-test-1/accept" && request.method === "POST") {
    if (key !== "app" || !authorized(request, session)
      || request.headers["x-csrf-token"] !== session.csrf) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    if (foundingOwnerSuccessionStatus !== "pending_acceptance") return sendJson(response, 409, { message: "Succession request is no longer pending." });
    foundingOwnerSuccessionStatus = "completed";
    return sendJson(response, 200, {
      successionId: "founding-owner-succession-test-1",
      status: "completed",
      foundingOwnerUserId: "shared-session-test-user",
      appointmentId: "founding-owner-appointment-test-1",
    });
  }

  if (url.pathname === "/api/v1/organizations/app-org-1/members/app-org-membership-1/accept" && request.method === "POST") {
    if (key !== "app" || !authorized(request, session)
      || request.headers["x-csrf-token"] !== session.csrf) {
      return sendJson(response, 403, { message: "Invalid test session or CSRF token." });
    }
    if (organizationInvitationStatus !== "pending") return sendJson(response, 409, { message: "Invitation is no longer pending." });
    organizationInvitationStatus = "active";
    return sendJson(response, 200, {
      membershipId: "app-org-membership-1",
      organizationId: "app-org-1",
      status: "active",
    });
  }


  if (url.pathname.startsWith("/api/v1/platform/marketplace-administrators") && (key !== "app" || !marketplaceAdministratorManagementTest || !authorized(request, session))) {
    return sendJson(response, 403, { message: "Global Administrator authority is required." });
  }

  if (key === "app" && marketplaceAdministratorManagementTest && authorized(request, session)) {
    if (url.pathname === "/api/v1/platform/role-candidates" && request.method === "GET") return sendJson(response, 200, []);
    if (url.pathname === "/api/v1/platform/roles" && request.method === "GET") return sendJson(response, 200, [
      { role: "Global Administrator", level: 1, description: "Protected platform authority." },
      { role: "Central Platform Administrator", level: 2, description: "Delegated platform administration." }
    ]);
    if (url.pathname === "/api/v1/platform/role-assignments" && request.method === "GET") return sendJson(response, 200, []);
    if (url.pathname === "/api/v1/platform/permissions" && request.method === "GET") return sendJson(response, 200, [
      { id: "platform-permission-overview", key: "platform.overview.view", name: "Platform overview", description: "View platform overview.", scope: "platform" },
      { id: "platform-permission-roles", key: "platform.roles.read", name: "Manage roles", description: "Read platform roles.", scope: "platform" },
      { id: "marketplace-permission-overview", key: "marketplace.overview.view", name: "Marketplace overview", description: "View Marketplace overview.", scope: "marketplace" },
      { id: "marketplace-permission-review", key: "marketplace.listings.review", name: "Review listings", description: "Review Marketplace listings.", scope: "marketplace" }
    ]);
    if (url.pathname === "/api/v1/platform/marketplace-administrators/candidates" && request.method === "GET") return sendJson(response, 200,
      marketplaceAdministratorAppointment ? [] : [{ id: "marketplace-admin-candidate-1", fullName: "Marketplace Test Administrator", status: "active", emailVerifiedAt: "2026-12-01T10:00:00.000Z" }]
    );
    if (url.pathname === "/api/v1/platform/marketplace-administrators/permissions" && request.method === "GET") return sendJson(response, 200, [
      { id: "marketplace-permission-overview", key: "marketplace.overview.view", name: "Marketplace overview", description: "View Marketplace overview.", scope: "marketplace" },
      { id: "marketplace-permission-review", key: "marketplace.listings.review", name: "Review listings", description: "Review Marketplace listings.", scope: "marketplace" }
    ]);
    if (url.pathname === "/api/v1/platform/marketplace-administrators" && request.method === "GET") return sendJson(response, 200,
      marketplaceAdministratorAppointment ? [{ ...marketplaceAdministratorAppointment, permissionKeys: marketplaceAdministratorPermissionKeys }] : []
    );
    if (url.pathname === "/api/v1/platform/marketplace-administrators" && request.method === "POST") {
      if (request.headers["x-csrf-token"] !== session.csrf) return sendJson(response, 403, { message: "Invalid test CSRF token." });
      const body = await readBody(request);
      if (body.userId !== "marketplace-admin-candidate-1" || !Array.isArray(body.permissionKeys) || !body.permissionKeys.length || !body.reason?.trim()) return sendJson(response, 400, { message: "Invalid appointment payload." });
      if (body.permissionKeys.some((permission) => !["marketplace.overview.view", "marketplace.listings.review"].includes(permission))) return sendJson(response, 400, { message: "Only Marketplace-scoped permissions may be assigned." });
      marketplaceAdministratorPermissionKeys = [...body.permissionKeys];
      marketplaceAdministratorAppointment = { id: "marketplace-admin-appointment-1", assignedAt: "2026-12-06T10:00:00.000Z", reason: body.reason, user: { id: "marketplace-admin-candidate-1", fullName: "Marketplace Test Administrator", status: "active" } };
      return sendJson(response, 201, { id: marketplaceAdministratorAppointment.id, userId: "marketplace-admin-candidate-1", assignedAt: marketplaceAdministratorAppointment.assignedAt, permissionKeys: marketplaceAdministratorPermissionKeys });
    }
    if (url.pathname === "/api/v1/platform/marketplace-administrators/marketplace-admin-appointment-1/permissions" && request.method === "PUT") {
      if (request.headers["x-csrf-token"] !== session.csrf) return sendJson(response, 403, { message: "Invalid test CSRF token." });
      const body = await readBody(request);
      if (!marketplaceAdministratorAppointment || !Array.isArray(body.permissionKeys) || !body.permissionKeys.length || !body.reason?.trim()) return sendJson(response, 400, { message: "Invalid permission replacement payload." });
      if (body.permissionKeys.some((permission) => !["marketplace.overview.view", "marketplace.listings.review"].includes(permission))) return sendJson(response, 400, { message: "Only Marketplace-scoped permissions may be assigned." });
      marketplaceAdministratorPermissionKeys = [...body.permissionKeys];
      return sendJson(response, 200, { id: marketplaceAdministratorAppointment.id, permissionKeys: marketplaceAdministratorPermissionKeys });
    }
    if (url.pathname === "/api/v1/platform/marketplace-administrators/marketplace-admin-appointment-1" && request.method === "DELETE") {
      if (request.headers["x-csrf-token"] !== session.csrf) return sendJson(response, 403, { message: "Invalid test CSRF token." });
      const body = await readBody(request);
      if (!marketplaceAdministratorAppointment || !body.reason?.trim()) return sendJson(response, 400, { message: "A revocation reason is required." });
      marketplaceAdministratorAppointment = null;
      marketplaceAdministratorPermissionKeys = [];
      return sendJson(response, 200, { id: "marketplace-admin-appointment-1", revoked: true });
    }
  }

  return sendJson(response, 404, { message: "Unknown test endpoint." });
});

server.listen(3001, "127.0.0.1", () => {
  process.stdout.write("AssetPass mock auth backend listening on 127.0.0.1:3001\n");
});
