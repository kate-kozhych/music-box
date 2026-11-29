import {
  ACCOUNT_URL,
  CSRF_HEADER,
  CSRF_VALUE,
  LOGOUT_URL,
  endSession,
  refreshAccessToken,
  settlePendingRefresh,
  withSessionLock,
} from "@/api/baseQuery";
import type { AuthResponse } from "@/api/generated/identityApi";
import { getAccessToken, getSessionEpoch, setAccessToken } from "@/api/tokenStore";
import type { AppDispatch, RootState } from "@/app/store";
import { restoreUnavailable, signedIn, signedOut } from "@/features/auth/authSlice";
import type { SessionUser } from "@/features/auth/authSlice";
import { publishSession, subscribeToSession } from "@/features/auth/sessionChannel";

type AccountResult =
  { kind: "ok"; account: SessionUser } | { kind: "unauthorized" } | { kind: "unavailable" };

export type AccountFetcher = () => Promise<AccountResult>;

export async function initialiseSession(
  dispatch: AppDispatch,
  fetchAccount: AccountFetcher = defaultFetchAccount,
): Promise<void> {
  const outcome = await refreshAccessToken();
  if (outcome === "unavailable") {
    dispatch(restoreUnavailable());
    return;
  }
  if (outcome !== "refreshed") {
    dispatch(signedOut());
    return;
  }
  const epoch = getSessionEpoch();
  const result = await fetchAccount().catch((): AccountResult => ({ kind: "unavailable" }));
  if (epoch !== getSessionEpoch()) {
    return;
  }
  if (result.kind === "ok") {
    dispatch(signedIn(result.account));
  } else if (result.kind === "unauthorized") {
    endSession();
  } else {
    dispatch(restoreUnavailable());
  }
}

async function defaultFetchAccount(): Promise<AccountResult> {
  const response = await fetch(ACCOUNT_URL, {
    headers: authorizationHeader(getAccessToken()),
    credentials: "same-origin",
  });
  if (response.status === 401 || response.status === 403) {
    return { kind: "unauthorized" };
  }
  if (!response.ok) {
    return { kind: "unavailable" };
  }
  return { kind: "ok", account: (await response.json()) as SessionUser };
}

export function startSession(dispatch: AppDispatch, auth: AuthResponse): void {
  endSession();
  setAccessToken(auth.access_token, auth.expires_in);
  dispatch(signedIn(auth.user));
  publishSession({ type: "signed-in", userId: auth.user.id });
}

export async function logout(dispatch: AppDispatch): Promise<void> {
  await settlePendingRefresh();
  await withSessionLock(async () => {
    const token = getAccessToken();
    endSession();
    dispatch(signedOut());
    try {
      await fetch(LOGOUT_URL, {
        method: "POST",
        credentials: "same-origin",
        headers: { [CSRF_HEADER]: CSRF_VALUE, ...authorizationHeader(token) },
      });
    } catch {
      console.warn("The logout request failed; only the local session was ended.");
    }
  });
  publishSession({ type: "signed-out" });
}

export function forgetSession(): void {
  endSession();
  publishSession({ type: "signed-out" });
}

export function followOtherTabs(dispatch: AppDispatch, getState: () => RootState): () => void {
  return subscribeToSession((message) => {
    const { user, status } = getState().auth;
    if (message.type === "signed-out") {
      if (user !== null || getAccessToken() !== null) {
        endSession();
      }
      return;
    }
    if (status !== "initialising" && user?.id !== message.userId) {
      void adoptOtherTabSession(dispatch);
    }
  });
}

async function adoptOtherTabSession(dispatch: AppDispatch): Promise<void> {
  await settlePendingRefresh();
  endSession();
  await initialiseSession(dispatch);
}

function authorizationHeader(token: string | null): Record<string, string> {
  return token === null ? {} : { Authorization: `Bearer ${token}` };
}
