import { useUnreadCountApiV1NotificationsUnreadCountGetQuery } from "@/api/generated/notificationApi";
import { useAppSelector } from "@/app/store";
import { useDocumentVisible } from "@/shared/hooks/useDocumentVisible";

export const UNREAD_POLL_MS = 60_000;
const REFRESH_ON_RETURN_SECONDS = 30;

export function useUnreadCount(): number | null {
  const signedIn = useAppSelector((state) => state.auth.user !== null);
  const visible = useDocumentVisible();
  const { currentData } = useUnreadCountApiV1NotificationsUnreadCountGetQuery(undefined, {
    skip: !signedIn || !visible,
    pollingInterval: UNREAD_POLL_MS,
    refetchOnMountOrArgChange: REFRESH_ON_RETURN_SECONDS,
  });
  return signedIn && currentData ? currentData.count : null;
}
