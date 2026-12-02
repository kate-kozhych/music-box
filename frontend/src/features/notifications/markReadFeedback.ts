import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";

import { restoreUnavailable, signedIn, signedOut } from "@/features/auth/authSlice";

export type MarkReadFailure = {
  notificationId: string;
  summary: string;
  reason: string;
};

type State = { failure: MarkReadFailure | null };

const initialState: State = { failure: null };

const markReadFeedbackSlice = createSlice({
  name: "markReadFeedback",
  initialState,
  reducers: {
    markReadFailed(state, action: PayloadAction<MarkReadFailure>) {
      state.failure = action.payload;
    },
    markReadSettled(state, action: PayloadAction<string>) {
      if (state.failure?.notificationId === action.payload) {
        state.failure = null;
      }
    },
    markReadFeedbackDismissed(state) {
      state.failure = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(signedIn, () => initialState)
      .addCase(signedOut, () => initialState)
      .addCase(restoreUnavailable, () => initialState);
  },
});

export const { markReadFailed, markReadSettled, markReadFeedbackDismissed } =
  markReadFeedbackSlice.actions;
export const markReadFeedbackReducer = markReadFeedbackSlice.reducer;
