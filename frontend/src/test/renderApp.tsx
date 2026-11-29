import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

import { clearAccessToken } from "@/api/tokenStore";
import { routes } from "@/app/routes";
import { clearSessionData, store } from "@/app/store";
import { signedIn } from "@/features/auth/authSlice";
import type { SessionUser } from "@/features/auth/authSlice";

export const ann: SessionUser = {
  id: "user-ann",
  username: "ann",
  display_name: "Ann",
  avatar_url: null,
  role: "USER",
};

export const admin: SessionUser = { ...ann, id: "user-ada", username: "ada", role: "ADMIN" };

export function resetSession(): void {
  clearAccessToken();
  clearSessionData(store.dispatch);
}

export function signIn(user: SessionUser): void {
  store.dispatch(signedIn(user));
}

export function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
  return { ...view, router };
}
