import { Navigate } from "react-router";

import { useAppSelector } from "@/app/store";

export function MyDiaryRedirect() {
  const user = useAppSelector((state) => state.auth.user);
  if (user === null) {
    return null;
  }
  return <Navigate to={`/u/${encodeURIComponent(user.username)}/diary`} replace />;
}
