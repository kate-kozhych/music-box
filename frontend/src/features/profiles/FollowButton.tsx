import { useLocation } from "react-router";

import {
  useUsersFollowDestroyMutation,
  useUsersFollowUpdateMutation,
} from "@/api/generated/coreApi";
import { loginPath } from "@/app/routing/returnTo";
import { useAppSelector } from "@/app/store";
import { describeProblem, problemKind } from "@/api/problem";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button, ButtonLink } from "@/shared/ui/Button";

import styles from "./profile.module.css";

export function FollowButton({
  username,
  displayName,
  follows,
}: {
  username: string;
  displayName: string;
  follows: boolean | null;
}) {
  const user = useAppSelector((state) => state.auth.user);
  const location = useLocation();
  const online = useOnlineStatus();
  const [follow, followState] = useUsersFollowUpdateMutation();
  const [unfollow, unfollowState] = useUsersFollowDestroyMutation();
  const busy = followState.isLoading || unfollowState.isLoading;
  const error = followState.error ?? unfollowState.error;

  if (user === null) {
    return (
      <ButtonLink to={loginPath(location)} variant="secondary">
        Log in to follow
      </ButtonLink>
    );
  }
  if (follows === null || user.username === username) {
    return null;
  }
  const target = { username: encodeURIComponent(username) };
  return (
    <span className={styles.follow}>
      <Button
        variant={follows ? "secondary" : "primary"}
        busy={busy}
        disabled={!online}
        aria-label={`${follows ? "Unfollow" : "Follow"} ${displayName}`}
        onClick={() => {
          void (follows ? unfollow(target) : follow(target));
        }}
      >
        {follows ? "Following" : "Follow"}
      </Button>
      {error !== undefined && (
        <span role="alert" className={styles.followError}>
          {problemKind(error) === "not_found"
            ? "This account is no longer available."
            : `${describeProblem(error).title}. Try again.`}
        </span>
      )}
    </span>
  );
}
