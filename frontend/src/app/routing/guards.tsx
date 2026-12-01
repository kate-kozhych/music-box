import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation, useSearchParams } from "react-router";

import { useAppDispatch, useAppSelector } from "@/app/store";
import { isAdmin } from "@/features/auth/authSlice";
import { initialiseSession } from "@/features/auth/session";
import { ErrorState } from "@/shared/ui/States";

import { RETURN_PARAM, loginPath, safeReturnPath } from "./returnTo";

function SessionUnavailable() {
  const dispatch = useAppDispatch();
  return (
    <ErrorState
      title="We couldn't restore your session"
      description="musicbox is not responding right now. Your sign-in is kept; retry in a moment."
      onRetry={() => {
        void initialiseSession(dispatch);
      }}
    />
  );
}

export function RequireAuth({ children }: { children?: ReactNode }) {
  const { user, status } = useAppSelector((state) => state.auth);
  const location = useLocation();
  if (status === "unavailable") {
    return <SessionUnavailable />;
  }
  if (user === null) {
    return <Navigate to={loginPath(location)} replace />;
  }
  return children ?? <Outlet />;
}

export function RequireAdmin({ children }: { children?: ReactNode }) {
  const user = useAppSelector((state) => state.auth.user);
  if (!isAdmin(user)) {
    return (
      <ErrorState
        heading
        title="You don't have permission"
        description="This area is for administrators."
      />
    );
  }
  return children ?? <Outlet />;
}

export function GuestOnly({ children }: { children?: ReactNode }) {
  const user = useAppSelector((state) => state.auth.user);
  const [params] = useSearchParams();
  if (user !== null) {
    return <Navigate to={safeReturnPath(params.get(RETURN_PARAM))} replace />;
  }
  return children ?? <Outlet />;
}
