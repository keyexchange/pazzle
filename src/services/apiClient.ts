import type {
  AuditEventInfo,
  LockoutPolicyInfo,
  LockoutProfileId,
  LockoutStateInfo,
  PublicAccountInfo,
  PublicEntropySummary,
  SequencePayload,
} from "../types.ts";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class PazzleApiClient {
  private csrfToken: string | null = null;
  private readonly fetchImpl: typeof fetch;
  private readonly baseUrl: string;

  constructor(options: { fetchImpl?: typeof fetch; baseUrl?: string } = {}) {
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.baseUrl = options.baseUrl ?? "";
  }

  async ensureCsrf(): Promise<string> {
    if (this.csrfToken) {
      return this.csrfToken;
    }
    const res = await this.request<{ csrfToken: string }>("GET", "/api/csrf");
    this.csrfToken = res.csrfToken;
    return this.csrfToken;
  }

  clearCsrf(): void {
    this.csrfToken = null;
  }

  async health(): Promise<{
    status: string;
    version: string;
    wasmCoreVersion: string;
    statesPerMove: number;
    accountsEnrolled: number;
  }> {
    return this.request("GET", "/api/health");
  }

  async listPolicies(): Promise<{ policies: LockoutPolicyInfo[] }> {
    return this.request("GET", "/api/policies");
  }

  async getSession(): Promise<{
    authenticated: boolean;
    account: PublicAccountInfo | null;
    auditEvents: AuditEventInfo[];
  }> {
    return this.request("GET", "/api/session");
  }

  async analyze(params: {
    tenantId: string;
    username: string;
    lockoutProfile: LockoutProfileId;
    sequence: SequencePayload;
  }): Promise<{
    evaluation: PublicEntropySummary;
    meetsPolicy: boolean;
    minRequiredBits: number;
    maxAttempts100y: number;
  }> {
    return this.request("POST", "/api/analyze", params, true);
  }

  async enroll(params: {
    tenantId: string;
    username: string;
    displayName: string;
    lockoutProfile: LockoutProfileId;
    sequence: SequencePayload;
  }): Promise<{
    account: PublicAccountInfo;
    evaluation: PublicEntropySummary;
    csrfToken: string;
  }> {
    const res = await this.request<{
      account: PublicAccountInfo;
      evaluation: PublicEntropySummary;
      csrfToken: string;
    }>("POST", "/api/enroll", params, true);
    this.csrfToken = res.csrfToken;
    return res;
  }

  async challenge(params: { tenantId: string; username: string }): Promise<{
    challengeNonce: string;
    expiresAtMs: number;
    lockout: LockoutStateInfo;
  }> {
    return this.request("POST", "/api/challenge", params, true);
  }

  async verify(params: {
    tenantId: string;
    username: string;
    challengeNonce: string;
    sequence: SequencePayload;
  }): Promise<{
    authenticated: boolean;
    account: PublicAccountInfo;
    csrfToken: string;
  }> {
    const res = await this.request<{
      authenticated: boolean;
      account: PublicAccountInfo;
      csrfToken: string;
    }>("POST", "/api/verify", params, true);
    this.csrfToken = res.csrfToken;
    return res;
  }

  async rotateSequence(params: {
    currentSequence: SequencePayload;
    newSequence: SequencePayload;
  }): Promise<{ account: PublicAccountInfo }> {
    return this.request("POST", "/api/account/rotate", params, true);
  }

  async updatePolicy(lockoutProfile: LockoutProfileId): Promise<{ account: PublicAccountInfo }> {
    return this.request("POST", "/api/account/policy", { lockoutProfile }, true);
  }

  async logout(): Promise<{ authenticated: boolean }> {
    const res = await this.request<{ authenticated: boolean }>("POST", "/api/logout", {}, true);
    this.csrfToken = null;
    return res;
  }

  async deleteAccount(): Promise<{ deleted: boolean }> {
    const res = await this.request<{ deleted: boolean }>("DELETE", "/api/account", undefined, true);
    this.csrfToken = null;
    return res;
  }

  private async request<T>(
    method: "GET" | "POST" | "DELETE",
    path: string,
    body?: unknown,
    needsCsrf = false,
  ): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (needsCsrf) {
      const token = await this.ensureCsrf();
      headers["X-CSRF-Token"] = token;
    }
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      credentials: "same-origin",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = (await response.json()) as Record<string, unknown>;
    if (!response.ok) {
      throw new ApiError(
        response.status,
        typeof data.error === "string" ? data.error : "REQUEST_FAILED",
        typeof data.message === "string" ? data.message : "Request failed.",
        data.details && typeof data.details === "object"
          ? (data.details as Record<string, unknown>)
          : undefined,
      );
    }
    return data as T;
  }
}
