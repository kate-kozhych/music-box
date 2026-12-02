import { useAppDispatch, useAppSelector } from "@/app/store";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";

import { markReadFeedbackDismissed } from "./markReadFeedback";
import { useMarkRead } from "./useMarkRead";

export function MarkReadFailureBanner({ className }: { className?: string | undefined }) {
  const dispatch = useAppDispatch();
  const online = useOnlineStatus();
  const failure = useAppSelector((state) => state.markReadFeedback.failure);
  const { markInBackground, isLoading } = useMarkRead();

  if (failure === null) {
    return null;
  }

  return (
    <div className={className} role="alert">
      <span>
        Couldn&apos;t mark &ldquo;{failure.summary}&rdquo; as read: {failure.reason}. It stays
        unread.
      </span>
      <span>
        <Button
          variant="ghost"
          disabled={isLoading || !online}
          onClick={() => {
            void markInBackground(failure.notificationId, failure.summary);
          }}
        >
          Try again
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            dispatch(markReadFeedbackDismissed());
          }}
        >
          Dismiss
        </Button>
      </span>
    </div>
  );
}
