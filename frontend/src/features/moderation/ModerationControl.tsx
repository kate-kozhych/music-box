import { useRef, useState } from "react";

import { useModerationHideMutation, useModerationRestoreMutation } from "@/api/generated/coreApi";
import type { ModerationHideApiArg } from "@/api/generated/coreApi";
import type { ApiError } from "@/api/problem";
import { getSessionEpoch } from "@/api/tokenStore";
import { useAppSelector } from "@/app/store";
import { isAdmin } from "@/features/auth/authSlice";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";

import styles from "./moderation.module.css";
import { moderationFailure } from "./moderationErrors";
import { REASON_MAX, ReasonDialog } from "./ReasonDialog";
import type { SubmitOutcome } from "./ReasonDialog";

export type ModeratedType = ModerationHideApiArg["contentType"];

type Props = {
  contentType: ModeratedType;
  contentId: string;
  hidden: boolean;
  label: string;
};

export function ModerationControl(props: Props) {
  const user = useAppSelector((state) => state.auth.user);
  if (!isAdmin(user)) {
    return null;
  }
  return <ModerationActions key={user?.id} {...props} />;
}

function ModerationActions({ contentType, contentId, hidden, label }: Props) {
  const online = useOnlineStatus();
  const openerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [hide] = useModerationHideMutation();
  const [restore] = useModerationRestoreMutation();
  const args = { contentType, contentId: encodeURIComponent(contentId) };

  const run = async (
    send: () => Promise<{ error?: ApiError }>,
    action: "hide" | "restore",
    done: string,
  ): Promise<SubmitOutcome> => {
    const epoch = getSessionEpoch();
    const result = await send();
    if (epoch !== getSessionEpoch()) {
      return "stale";
    }
    if (result.error === undefined) {
      setOpen(false);
      setNotice(done);
      return "done";
    }
    return moderationFailure(result.error, action);
  };

  const close = () => {
    setOpen(false);
  };

  return (
    <div className={styles.control}>
      <Button
        ref={openerRef}
        variant={hidden ? "secondary" : "danger"}
        disabled={!online}
        onClick={() => {
          setNotice("");
          setOpen(true);
        }}
      >
        {hidden ? "Restore" : "Hide"}
        <span className="visually-hidden"> {label}</span>
      </Button>
      <p className={styles.notice} role="status">
        {notice}
      </p>
      {open &&
        (hidden ? (
          <ReasonDialog
            title={`Restore ${label}?`}
            description="It becomes visible again to everyone who could see it before."
            confirmLabel="Restore"
            busyLabel="Restoring…"
            variant="primary"
            openerRef={openerRef}
            onClose={close}
            onSubmit={() => run(() => restore(args), "restore", `Restored ${label}.`)}
          />
        ) : (
          <ReasonDialog
            title={`Hide ${label}?`}
            description="Hidden content disappears for everyone except its author and admins. The author sees your reason."
            confirmLabel="Hide"
            busyLabel="Hiding…"
            reasonHint={`Required, up to ${REASON_MAX} characters. Shown to the author.`}
            openerRef={openerRef}
            onClose={close}
            onSubmit={(reason) =>
              run(() => hide({ ...args, hideRequest: { reason } }), "hide", `Hid ${label}.`)
            }
          />
        ))}
    </div>
  );
}
