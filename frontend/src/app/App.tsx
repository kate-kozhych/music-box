import { useEffect, useMemo } from "react";
import { Provider } from "react-redux";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import type { RouteObject } from "react-router";

import { routes } from "@/app/routes";
import { store, useAppSelector } from "@/app/store";
import { followOtherTabs, initialiseSession } from "@/features/auth/session";
import { LoadingState } from "@/shared/ui/States";

import "@/shared/tokens.css";

function SessionGate({ routes: appRoutes }: { routes: RouteObject[] }) {
  const status = useAppSelector((state) => state.auth.status);
  const router = useMemo(() => createBrowserRouter(appRoutes), [appRoutes]);
  if (status === "initialising") {
    return <LoadingState label="Opening musicbox" />;
  }
  return <RouterProvider router={router} />;
}

export function App() {
  useEffect(() => {
    void initialiseSession(store.dispatch);
    return followOtherTabs(store.dispatch, store.getState);
  }, []);

  return (
    <Provider store={store}>
      <SessionGate routes={routes} />
    </Provider>
  );
}
