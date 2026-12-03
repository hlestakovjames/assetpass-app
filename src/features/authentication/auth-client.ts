const API_BASE_URL = "/api/v1";

export type IdentityOrganization = {
  id: string;
  displayName: string;
  category: string;
  status: string;
  membership: {
    id: string;
    status: string;
    createdAt: string;
    joinedAt: string | null;
  };
  roles: Array<{ key: string; name: string }>;
  permissions: string[];
};

export type AvailableWorkspace = {
  type: "platform" | "individual" | "organization";
  id?: string;
  label: string;
  href: string;
};

export type ApplicationEntitlementState = {
  active: boolean;
  grantedAt: string | null;
};

export type MarketplaceOrganizationRepresentation = {
  grantId: string;
  organizationId: string;
  displayName: string;
  effectiveAt: string;
  expiresAt: string | null;
  authorityBasis: string;
};

export type AuthenticatedUser = {
  id: string;
  fullName: string;
  email: string;
  status: string;
  applicationEntitlements?: {
    assetpassApp: ApplicationEntitlementState;
    marketplace: ApplicationEntitlementState;
  };
  marketplaceOrganizationRepresentations?: MarketplaceOrganizationRepresentation[];
  profile: {
    firstName: string;
    middleName: string | null;
    lastName: string;
    phoneNumber: string;
    alternativePhone: string | null;
    countryCode: string;
    regionId: string | null;
    cityId: string | null;
    county: string | null;
    city: string | null;
    physicalAddress: string | null;
    postalAddress: string | null;
    occupation: string | null;
    preferredContactMethod: string;
    profilePhotoUrl: string | null;
  } | null;
  platformRoles: string[];
  platformPermissions: string[];
  organizations: IdentityOrganization[];
  availableWorkspaces: AvailableWorkspace[];
  defaultWorkspace: AvailableWorkspace | null;
  selectedWorkspace?: AvailableWorkspace | null;
};

export type LoginResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: AuthenticatedUser;
};

type RefreshResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
};

type AuthListener = (user: AuthenticatedUser | null) => void;

let accessToken: string | null = null;
let csrfToken: string | null = null;
let currentUser: AuthenticatedUser | null = null;

let refreshInFlight: Promise<string | null> | null = null;
let restoreInFlight: Promise<AuthenticatedUser | null> | null = null;

const listeners = new Set<AuthListener>();

function notifyAuthListeners() {
  for (const listener of listeners) {
    listener(currentUser);
  }
}

function setAuthenticatedState(
  token: string,
  user: AuthenticatedUser,
) {
  accessToken = token;
  currentUser = user;
  notifyAuthListeners();
}

function clearLocalSession() {
  accessToken = null;
  csrfToken = null;
  currentUser = null;
  notifyAuthListeners();
}

async function readPayload<T>(response: Response): Promise<T | null> {
  return response.json().catch(() => null) as Promise<T | null>;
}

async function isInvalidCsrfResponse(response: Response): Promise<boolean> {
  if (response.status !== 403) return false;
  const payload = await response.clone().json().catch(() => null) as { message?: unknown } | null;
  return payload?.message === "Invalid CSRF token.";
}

function getErrorMessage(
  payload: unknown,
  fallback: string,
): string {
  if (
    payload &&
    typeof payload === "object" &&
    "message" in payload
  ) {
    const message = (payload as { message?: unknown }).message;

    if (typeof message === "string") {
      return message;
    }

    if (
      Array.isArray(message) &&
      message.every((item) => typeof item === "string")
    ) {
      return message.join(", ");
    }
  }

  return fallback;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function getCurrentUser(): AuthenticatedUser | null {
  return currentUser;
}

export function subscribeToAuth(
  listener: AuthListener,
): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

let csrfBootstrapInFlight: Promise<string> | null = null;

async function bootstrapCsrfToken(): Promise<string> {
  if (csrfBootstrapInFlight) return csrfBootstrapInFlight;

  const operation = (async () => {
    const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const payload = await readPayload<{ csrfToken?: string }>(response);
    if (!response.ok || typeof payload?.csrfToken !== "string") {
      throw new Error(
        getErrorMessage(payload, "Unable to establish a secure authentication session."),
      );
    }
    csrfToken = payload.csrfToken;
    return csrfToken;
  })();

  csrfBootstrapInFlight = operation;
  try {
    return await operation;
  } finally {
    if (csrfBootstrapInFlight === operation) csrfBootstrapInFlight = null;
  }
}

export async function login(
  email: string,
  password: string,
): Promise<LoginResponse> {
  // Do not let the initial cookie-session restore finish after this login
  // and clear the freshly authenticated in-memory access token.
  if (restoreInFlight) {
    await restoreInFlight.catch(() => null);
  }

  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const payload = await readPayload<LoginResponse & { message?: unknown }>(
    response,
  );

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        payload,
        "Unable to sign in. Check your credentials and try again.",
      ),
    );
  }

  if (
    !payload ||
    typeof payload.accessToken !== "string" ||
    !payload.user ||
    typeof payload.user.id !== "string"
  ) {
    throw new Error(
      "The authentication server returned an invalid response.",
    );
  }

  accessToken = payload.accessToken;

  try {
    await bootstrapCsrfToken();
  } catch (error) {
    clearLocalSession();
    throw error;
  }

  setAuthenticatedState(payload.accessToken, payload.user);

  return payload;
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const refreshOperation = (async () => {
    let token = csrfToken ?? (await bootstrapCsrfToken());

    const makeRefreshRequest = () => fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json", "X-CSRF-Token": token },
    });

    let response = await makeRefreshRequest();
    if (await isInvalidCsrfResponse(response)) {
      token = await bootstrapCsrfToken();
      response = await makeRefreshRequest();
    }

    const payload = await readPayload<RefreshResponse>(response);

    if (
      !response.ok ||
      !payload ||
      typeof payload.accessToken !== "string"
    ) {
      clearLocalSession();
      return null;
    }

    accessToken = payload.accessToken;
    return payload.accessToken;
  })();

  refreshInFlight = refreshOperation;

  try {
    return await refreshOperation;
  } finally {
    if (refreshInFlight === refreshOperation) {
      refreshInFlight = null;
    }
  }
}

export async function restoreSession(): Promise<AuthenticatedUser | null> {
  if (restoreInFlight) {
    return restoreInFlight;
  }

  const restoreOperation = (async () => {
    await bootstrapCsrfToken();

    const token = await refreshAccessToken();

    if (!token) {
      return null;
    }

    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    const user = await readPayload<AuthenticatedUser>(response);

    if (
      !response.ok ||
      !user ||
      typeof user.id !== "string"
    ) {
      clearLocalSession();
      return null;
    }

    setAuthenticatedState(token, user);
    return user;
  })();

  restoreInFlight = restoreOperation;

  try {
    return await restoreOperation;
  } finally {
    if (restoreInFlight === restoreOperation) {
      restoreInFlight = null;
    }
  }
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;

  const method = (init.method ?? "GET").toUpperCase();
  const csrfRequired = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  let requestCsrfToken = csrfRequired
    ? csrfToken ?? (await bootstrapCsrfToken())
    : null;

  const makeRequest = (bearerToken: string | null) => {
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    if (bearerToken) headers.set("Authorization", `Bearer ${bearerToken}`);
    if (requestCsrfToken) headers.set("X-CSRF-Token", requestCsrfToken);
    return fetch(url, { ...init, headers, credentials: "include", cache: "no-store" });
  };

  const sendWithCsrfRecovery = async (bearerToken: string | null): Promise<Response> => {
    let response = await makeRequest(bearerToken);
    if (csrfRequired && await isInvalidCsrfResponse(response)) {
      requestCsrfToken = await bootstrapCsrfToken();
      response = await makeRequest(bearerToken);
    }
    return response;
  };

  let response = await sendWithCsrfRecovery(accessToken);
  if (response.status !== 401 || !accessToken) return response;

  const refreshedToken = await refreshAccessToken();
  if (!refreshedToken) return response;

  response = await sendWithCsrfRecovery(refreshedToken);
  return response;
}



export type ProfileUpdateInput = {
  firstName: string;
  middleName?: string | null;
  lastName: string;
  phoneNumber: string;
  alternativePhone?: string | null;
  countryCode: string;
  countryName?: string;
  county?: string | null;
  city?: string | null;
  physicalAddress?: string | null;
  postalAddress?: string | null;
  occupation?: string | null;
  preferredContactMethod: "email" | "phone";
};

export async function updateProfile(input: ProfileUpdateInput): Promise<AuthenticatedUser> {
  const response = await apiFetch("/auth/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "Unable to update your profile. Please review your details and try again."));
  }
  const user = await restoreSession();
  if (!user) throw new Error("Your session could not be refreshed. Sign in again.");
  return user;
}

export type AppActivationProfile = {
  firstName: string;
  middleName: string | null;
  lastName: string;
  phoneNumber: string;
  alternativePhone: string | null;
  countryCode: string;
  county: string | null;
  city: string | null;
  physicalAddress: string | null;
  postalAddress: string | null;
  occupation: string | null;
  preferredContactMethod: 'email' | 'phone';
};

export async function activateAssetPassApp(
  profile: AppActivationProfile,
  termsAccepted: boolean,
  privacyNoticeAcknowledged: boolean,
): Promise<AuthenticatedUser> {
  const response = await apiFetch('/auth/application-entitlements/assetpass-app/opt-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, termsAccepted, privacyNoticeAcknowledged }),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, 'Unable to enable AssetPass App. Please review your details and try again.'));
  }
  return refreshAuthenticatedIdentity();
}

export async function optInMarketplace(): Promise<void> {
  const response = await apiFetch("/auth/application-entitlements/marketplace/opt-in", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ acknowledgementAccepted: true, marketplaceTermsAccepted: true }),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "Unable to activate Marketplace participation."));
  }
  await restoreSession();
}

export async function revokeMarketplace(reason: string): Promise<void> {
  const response = await apiFetch("/auth/application-entitlements/marketplace/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason }),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "Unable to revoke Marketplace participation."));
  }
  await restoreSession();
}

export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/auth/password-reset/request`, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email }),
  });
  const payload = await readPayload<{ message?: string }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "Unable to request password reset. Please try again."));
  }
  return { message: payload?.message ?? "If an account exists for that email address, password reset instructions will be sent shortly." };
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/password-reset/confirm`, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ token, newPassword }),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "This reset link is invalid or has expired."));
  }
  clearLocalSession();
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  if (!accessToken) throw new Error("Your session has expired. Sign in again.");
  const token = csrfToken ?? (await bootstrapCsrfToken());
  const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
      "X-CSRF-Token": token,
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "Unable to change your password. Please try again."));
  }
  clearLocalSession();
}

export async function logout(): Promise<void> {
  try {
    const token = csrfToken ?? (await bootstrapCsrfToken());

    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "X-CSRF-Token": token,
      },
    });
  } finally {
    clearLocalSession();
  }
}

export async function logoutAll(): Promise<void> {
  try {
    if (!accessToken) {
      return;
    }

    await fetch(`${API_BASE_URL}/auth/logout-all`, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
    });
  } finally {
    clearLocalSession();
  }
}


export type RegistrationInput = {
  accountType: "individual" | "organization";
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber: string;
  alternativePhone?: string;
  countryCode?: string;
  countryName?: string;
  county?: string;
  city?: string;
  physicalAddress?: string;
  postalAddress?: string;
  occupation?: string;
  preferredContactMethod?: "email" | "phone";
  organizationDisplayName?: string;
  legalName?: string;
  organizationType?: string;
  industrySector?: string;
  legalStructure?: string;
  registrationNumber?: string;
  registrationAuthority?: string;
  registrationDate?: string;
  contactEmail?: string;
  contactPhone?: string;
  alternativeEmail?: string;
  website?: string;
  description?: string;
  postalCode?: string;
  taxIdentifier?: string;
  position?: string;
  registrationRelationship?: string;
  authorityConfirmation?: string;
  termsAccepted: boolean;
  privacyNoticeAcknowledged: boolean;
};

export async function registerAccount(input: RegistrationInput): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input),
  });
  const payload = await readPayload<{ message?: string }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "Unable to create your account. Please try again."));
  }
  return { message: payload?.message ?? "Registration received. If this is a new account, it will be available for sign-in after internal review." };
}

export async function verifyEmailAddress(token: string): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/auth/verify-email`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ token }),
  });
  const payload = await readPayload<{ message?: string }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "This verification link is invalid or has expired."));
  }
  return { message: payload?.message ?? "Your email address has been verified. You can now sign in." };
}

export async function resendEmailVerification(email: string): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/auth/resend-verification`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email }),
  });
  const payload = await readPayload<{ message?: string }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, "Unable to request another verification email."));
  }
  return { message: payload?.message ?? "If the address can be registered, a verification email will be sent shortly." };
}


export async function refreshAuthenticatedIdentity(): Promise<AuthenticatedUser> {
  const response = await apiFetch('/auth/me', {
    method: 'GET',
    cache: 'no-store',
  });
  const user = await readPayload<AuthenticatedUser>(response);

  if (!response.ok || !user || typeof user.id !== 'string' || !accessToken) {
    throw new Error(
      getErrorMessage(user, 'Unable to refresh your AssetPass account context.'),
    );
  }

  setAuthenticatedState(accessToken, user);
  return user;
}

export async function activateIndividualWorkspace(): Promise<AuthenticatedUser> {
  const response = await apiFetch('/workspaces/individual/activate', {
    method: 'POST',
  });
  const payload = await readPayload<{ message?: unknown }>(response);

  if (!response.ok) {
    throw new Error(getErrorMessage(payload, 'Unable to activate your Individual Workspace.'));
  }

  return refreshAuthenticatedIdentity();
}

export async function deactivateIndividualWorkspace(): Promise<AuthenticatedUser> {
  const response = await apiFetch('/workspaces/individual/deactivate', {
    method: 'POST',
  });
  const payload = await readPayload<{ message?: unknown }>(response);

  if (!response.ok) {
    throw new Error(getErrorMessage(payload, 'Unable to deactivate your Individual Workspace.'));
  }

  return refreshAuthenticatedIdentity();
}

export async function selectWorkspaceContext(workspace: AvailableWorkspace): Promise<AuthenticatedUser> {
  const response = await apiFetch('/workspaces/context/select', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contextType: workspace.type,
      contextId: workspace.id ?? null,
    }),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, 'Unable to switch workspace context.'));
  }
  return refreshAuthenticatedIdentity();
}

export type OrganizationOnboardingInput = {
  representativeFirstName: string;
  representativeLastName: string;
  representativeEmail: string;
  representativePosition: string;
  registrationRelationship: string;
  authorityConfirmation: "yes";
  privacyNoticeAcknowledged: true;
  organizationDisplayName: string;
  organizationType: string;
  registrationStatus: 'registered' | 'established_by_law' | 'provisional' | 'informal' | 'emerging' | 'not_registered';
  establishmentReference?: string;
  organizationSubtype?: string;
  governanceDescription?: string;
  legalName?: string;
  industrySector?: string;
  legalStructure?: string;
  registrationNumber?: string;
  registrationAuthority?: string;
  registrationDate?: string;
  contactEmail: string;
  contactPhone: string;
  alternativeEmail?: string;
  website?: string;
  description?: string;
  countryCode?: string;
  countryName?: string;
  county?: string;
  city?: string;
  physicalAddress: string;
  postalAddress?: string;
  postalCode?: string;
  taxIdentifier?: string;
};

export async function submitOrganizationOnboardingApplication(
  input: OrganizationOnboardingInput,
): Promise<{
  applicationId: string;
  organizationId: string;
  status: string;
  message: string;
  onboardingSessionToken: string;
  onboardingSessionExpiresAt: string;
  verificationEmailSent: boolean;
}> {
  const response = await fetch(`${API_BASE_URL}/organizations/onboarding/applications`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input),
  });
  const payload = await readPayload<{
    applicationId?: string;
    organizationId?: string;
    status?: string;
    message?: unknown;
    onboardingSessionToken?: string;
    onboardingSessionExpiresAt?: string;
    verificationEmailSent?: boolean;
  }>(response);
  if (!response.ok) throw new Error(getErrorMessage(payload, "Unable to submit the organisation application."));
  if (
    !payload ||
    typeof payload.applicationId !== "string" ||
    typeof payload.organizationId !== "string" ||
    typeof payload.onboardingSessionToken !== "string" ||
    typeof payload.onboardingSessionExpiresAt !== "string"
  ) {
    throw new Error("The onboarding service returned an invalid application or session response.");
  }
  return {
    applicationId: payload.applicationId,
    organizationId: payload.organizationId,
    status: payload.status ?? "submitted_for_review",
    message: typeof payload.message === "string" ? payload.message : "Your organisation application has been submitted for platform review.",
    onboardingSessionToken: payload.onboardingSessionToken,
    onboardingSessionExpiresAt: payload.onboardingSessionExpiresAt,
    verificationEmailSent: payload.verificationEmailSent === true,
  };
}

export async function verifyOrganizationOnboardingEmail(token: string): Promise<{ message: string; organizationId?: string; onboardingSessionToken: string; onboardingSessionExpiresAt: string }> {
  const response = await fetch(`${API_BASE_URL}/organizations/onboarding/verify-email`, {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ token }),
  });
  const payload = await readPayload<{ message?: unknown; organizationId?: string; onboardingSessionToken?: string; onboardingSessionExpiresAt?: string }>(response);
  if (!response.ok) throw new Error(getErrorMessage(payload, "This organisation verification link is invalid or has expired."));
  if (typeof payload?.onboardingSessionToken !== "string" || typeof payload.onboardingSessionExpiresAt !== "string") {
    throw new Error("The onboarding session could not be established. Please contact support.");
  }
  return {
    message: typeof payload.message === "string" ? payload.message : "Representative email verified. Your organisation application is awaiting review.",
    organizationId: payload.organizationId,
    onboardingSessionToken: payload.onboardingSessionToken,
    onboardingSessionExpiresAt: payload.onboardingSessionExpiresAt,
  };
}

export async function resendOrganizationOnboardingVerification(representativeEmail: string): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/organizations/onboarding/resend-verification`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ representativeEmail }),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) throw new Error(getErrorMessage(payload, "Unable to request another representative verification email."));
  return { message: typeof payload?.message === "string" ? payload.message : "If a pending organisation application exists, a verification email will be sent." };
}

export type OrganizationOnboardingEvidenceData = {
  id: string;
  evidenceType: string;
  originalFileName: string;
  contentType: string;
  fileSizeBytes: number;
  uploadStatus: string;
  reviewStatus: string;
  uploadedAt: string | null;
  reviewedAt: string | null;
};

export type OrganizationOnboardingSessionData = {
  applicationId: string;
  status: string;
  representative: { firstName: string; lastName: string; email: string };
  organization: { id: string; displayName: string; status: string } | null;
  submittedAt: string | null;
  updatedAt: string;
  evidenceUploadEnabled: boolean;
  requiredEvidenceTypes: string[];
  evidence: OrganizationOnboardingEvidenceData[];
};

export async function getOrganizationOnboardingSession(token: string): Promise<OrganizationOnboardingSessionData> {
  const response = await fetch(`${API_BASE_URL}/organizations/onboarding/session`, {
    method: "GET",
    credentials: "omit",
    cache: "no-store",
    headers: { Accept: "application/json", "X-Organization-Onboarding-Session": token },
  });
  const payload = await readPayload<OrganizationOnboardingSessionData & { message?: unknown }>(response);
  if (!response.ok || !payload || typeof payload.applicationId !== "string") {
    throw new Error(getErrorMessage(payload, "Your organisation onboarding session has expired or is unavailable."));
  }
  return payload;
}

export async function uploadOrganizationEvidence(
  token: string,
  evidenceType: string,
  file: File,
): Promise<void> {
  const createResponse = await fetch(`${API_BASE_URL}/organizations/onboarding/session/evidence/upload-url`, {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Organization-Onboarding-Session': token,
    },
    body: JSON.stringify({
      evidenceType,
      originalFileName: file.name,
      contentType: file.type,
      fileSizeBytes: file.size,
    }),
  });
  const upload = await readPayload<{ evidenceId: string; uploadUrl: string; method: 'PUT'; headers: Record<string, string> } & { message?: unknown }>(createResponse);
  if (!createResponse.ok || !upload || typeof upload.uploadUrl !== 'string') {
    throw new Error(getErrorMessage(upload, 'Unable to prepare a secure evidence upload.'));
  }

  const storageResponse = await fetch(upload.uploadUrl, {
    method: upload.method,
    headers: upload.headers,
    body: file,
    credentials: 'omit',
    cache: 'no-store',
  });
  if (!storageResponse.ok) {
    throw new Error('The evidence file could not be uploaded to private storage. Please try again.');
  }

  const completeResponse = await fetch(`${API_BASE_URL}/organizations/onboarding/session/evidence/${encodeURIComponent(upload.evidenceId)}/complete`, {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    headers: { Accept: 'application/json', 'X-Organization-Onboarding-Session': token },
  });
  const completion = await readPayload<{ message?: unknown }>(completeResponse);
  if (!completeResponse.ok) {
    throw new Error(getErrorMessage(completion, 'The uploaded evidence could not be verified. Please upload it again.'));
  }
}
export async function closeOrganizationOnboardingSession(token: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/organizations/onboarding/session/close`, {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    headers: { Accept: "application/json", "X-Organization-Onboarding-Session": token },
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) throw new Error(getErrorMessage(payload, "Unable to close the onboarding session."));
}

export async function claimOrganizationWithToken(claimToken: string): Promise<AuthenticatedUser> {
  const response = await apiFetch('/organizations/onboarding/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ claimToken }),
  });
  const payload = await readPayload<{ message?: unknown }>(response);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, 'Unable to claim the organisation. Check the claim code and signed-in representative email.'));
  }
  return refreshAuthenticatedIdentity();
}
