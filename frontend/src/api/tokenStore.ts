let accessToken: string | null = null;
let accessSubject: string | null = null;
let expiresAt = 0;
let sessionEpoch = 0;

const EXPIRY_SKEW_MS = 5_000;

export function subjectOf(token: string): string | null {
  const payload = token.split(".")[1];
  if (payload === undefined) {
    return null;
  }
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const claims = JSON.parse(json) as { sub?: unknown };
    return typeof claims.sub === "string" ? claims.sub : null;
  } catch {
    return null;
  }
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function getAccessSubject(): string | null {
  return accessSubject;
}

export function getSessionEpoch(): number {
  return sessionEpoch;
}

export function setAccessToken(token: string, expiresInSeconds: number): void {
  accessToken = token;
  accessSubject = subjectOf(token);
  expiresAt = Date.now() + expiresInSeconds * 1000;
}

export function clearAccessToken(): void {
  accessToken = null;
  accessSubject = null;
  expiresAt = 0;
  sessionEpoch += 1;
}

export function isAccessTokenExpired(now: number = Date.now()): boolean {
  return accessToken === null || now >= expiresAt - EXPIRY_SKEW_MS;
}
