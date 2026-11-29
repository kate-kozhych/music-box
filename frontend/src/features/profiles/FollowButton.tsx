import { useLocation } from "react-router";

import {
  useUsersFollowDestroyMutation,
  useUsersFollowUpdateMutation,
} from "@/api/generated/coreApi";
import { loginPath } from "@/app/routing/returnTo";
import { useAppSelector } from "@/app/store";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button, ButtonLink } from "@/shared/ui/Button";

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
  const failed = followState.isError || unfollowState.isError;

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
    <span>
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
      {failed && (
        <span role="alert" className="visually-hidden">
          That didn&apos;t work. Try again.
        </span>
      )}
    </span>
  );
}
