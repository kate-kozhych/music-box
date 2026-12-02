import { useMarkReadApiV1NotificationsNotificationIdReadPostMutation } from "@/api/generated/notificationApi";
import { describeProblem, problemKind } from "@/api/problem";
import { getSessionEpoch } from "@/api/tokenStore";
import { useAppDispatch } from "@/app/store";

import { markReadFailed, markReadSettled } from "./markReadFeedback";

export type MarkReadOutcome = { ok: true } | { ok: false; reason: string } | { ok: "stale" };

export function useMarkRead() {
  const dispatch = useAppDispatch();
  const [markRead, state] = useMarkReadApiV1NotificationsNotificationIdReadPostMutation();

  const mark = async (notificationId: string): Promise<MarkReadOutcome> => {
    const epoch = getSessionEpoch();
    const result = await markRead({ notificationId: encodeURIComponent(notificationId) });
    if (epoch !== getSessionEpoch()) {
      return { ok: "stale" };
    }
    if (result.error !== undefined && problemKind(result.error) !== "not_found") {
      return { ok: false, reason: describeProblem(result.error).title };
    }
    dispatch(markReadSettled(notificationId));
    return { ok: true };
  };

  const markInBackground = async (notificationId: string, summary: string): Promise<void> => {
    const outcome = await mark(notificationId);
    if (outcome.ok === false) {
      dispatch(markReadFailed({ notificationId, summary, reason: outcome.reason }));
    }
  };

  return { mark, markInBackground, isLoading: state.isLoading };
}
