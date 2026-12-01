import { badgeText, unreadLabel } from "./notificationText";
import styles from "./notifications.module.css";

export function UnreadBadge({
  count,
  className,
  label = true,
}: {
  count: number | null;
  className?: string | undefined;
  label?: boolean;
}) {
  if (count === null || count <= 0) {
    return null;
  }
  return (
    <>
      <span
        className={className === undefined ? styles.badge : `${styles.badge} ${className}`}
        aria-hidden="true"
      >
        {badgeText(count)}
      </span>
      {label && <span className="visually-hidden">, {unreadLabel(count)}</span>}
    </>
  );
}
