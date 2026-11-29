import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";

import { identityApi } from "@/api/generated/identityApi";

export type SessionUser = {
  id: string;
  username: string;
  display_name: string;
  avatar_url?: string | null;
  role: string;
};

export type AuthStatus = "initialising" | "guest" | "authenticated" | "unavailable";

export type AuthState = {
  user: SessionUser | null;
  status: AuthStatus;
};

const initialState: AuthState = { user: null, status: "initialising" };

export function toSessionUser(account: SessionUser): SessionUser {
  const { id, username, display_name, avatar_url = null, role } = account;
  return { id, username, display_name, avatar_url, role };
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    signedIn(state, action: PayloadAction<SessionUser>) {
      state.user = toSessionUser(action.payload);
      state.status = "authenticated";
    },
    signedOut(state) {
      state.user = null;
      state.status = "guest";
    },
    restoreUnavailable(state) {
      state.user = null;
      state.status = "unavailable";
    },
  },
  extraReducers: (builder) => {
    builder
      .addMatcher(
        identityApi.endpoints.patchAccountApiV1AccountPatch.matchFulfilled,
        (state, action) => {
          if (state.user?.id === action.payload.id) {
            state.user = toSessionUser(action.payload);
          }
        },
      )
      .addMatcher(
        identityApi.endpoints.putAvatarApiV1AccountAvatarPut.matchFulfilled,
        (state, action) => {
          if (state.user !== null) {
            state.user.avatar_url = action.payload.avatar_url;
          }
        },
      )
      .addMatcher(
        identityApi.endpoints.deleteAvatarApiV1AccountAvatarDelete.matchFulfilled,
        (state) => {
          if (state.user !== null) {
            state.user.avatar_url = null;
          }
        },
      );
  },
});

export const { signedIn, signedOut, restoreUnavailable } = authSlice.actions;
export const authReducer = authSlice.reducer;

export const ADMIN_ROLE = "ADMIN";

export function isAdmin(user: SessionUser | null): boolean {
  return user?.role === ADMIN_ROLE;
}
