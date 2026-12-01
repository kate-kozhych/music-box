import { configureStore } from "@reduxjs/toolkit";
import type { TypedUseSelectorHook } from "react-redux";
import { useDispatch, useSelector } from "react-redux";

import { setSessionEndedHandler } from "@/api/baseQuery";
import "@/api/cacheTags";
import { coreEmptyApi } from "@/api/coreEmptyApi";
import "@/api/generated/notificationApi";
import { identityEmptyApi } from "@/api/identityEmptyApi";
import { notificationEmptyApi } from "@/api/notificationEmptyApi";
import { authReducer, signedOut } from "@/features/auth/authSlice";
import { markReadFeedbackReducer } from "@/features/notifications/markReadFeedback";

export function createAppStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      markReadFeedback: markReadFeedbackReducer,
      [identityEmptyApi.reducerPath]: identityEmptyApi.reducer,
      [coreEmptyApi.reducerPath]: coreEmptyApi.reducer,
      [notificationEmptyApi.reducerPath]: notificationEmptyApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(
        identityEmptyApi.middleware,
        coreEmptyApi.middleware,
        notificationEmptyApi.middleware,
      ),
  });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];

export function clearSessionData(dispatch: AppDispatch): void {
  dispatch(signedOut());
  dispatch(identityEmptyApi.util.resetApiState());
  dispatch(coreEmptyApi.util.resetApiState());
  dispatch(notificationEmptyApi.util.resetApiState());
}

export const store = createAppStore();

setSessionEndedHandler(() => {
  clearSessionData(store.dispatch);
});

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
