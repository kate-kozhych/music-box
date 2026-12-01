import { useRef, useState } from "react";
import type { RefObject } from "react";

import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import type { ButtonVariant } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { TextAreaField } from "@/shared/ui/TextField";

import styles from "./moderation.module.css";

export const REASON_MAX = 500;

export type ActionFailure = { message: string; field?: string | undefined; settled: boolean };

export type SubmitOutcome = "done" | "stale" | ActionFailure;

export function ReasonDialog({
  title,
  description,
  confirmLabel,
  busyLabel,
  variant = "danger",
  reasonHint,
  openerRef,
  onSubmit,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  busyLabel: string;
  variant?: ButtonVariant;
  reasonHint?: string | undefined;
  openerRef: RefObject<HTMLButtonElement | null>;
  onSubmit: (reason: string) => Promise<SubmitOutcome>;
  onClose: () => void;
}) {
  const online = useOnlineStatus();
  const askReason = reasonHint !== undefined;
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ActionFailure | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const trimmed = reason.trim();
  const missing =
    askReason && touched && trimmed.length === 0 ? "Give a reason before continuing." : undefined;
  const fieldError = failure?.field === "reason" ? failure.message : missing;

  const submit = async () => {
    setTouched(true);
    if (askReason && trimmed.length === 0) {
      reasonRef.current?.focus();
      return;
    }
    setFailure(null);
    setBusy(true);
    const outcome = await onSubmit(trimmed);
    if (outcome === "stale") {
      return;
    }
    setBusy(false);
    if (outcome !== "done") {
      setFailure(outcome);
    }
  };

  return (
    <Dialog title={title} description={description} returnFocusTo={openerRef} onClose={onClose}>
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {askReason && (
          <TextAreaField
            ref={reasonRef}
            label="Reason"
            hint={reasonHint}
            value={reason}
            maxLength={REASON_MAX}
            rows={3}
            required
            error={fieldError}
            onChange={(event) => {
              setReason(event.target.value);
            }}
            onBlur={() => {
              setTouched(true);
            }}
          />
        )}
        {failure !== null && failure.field === undefined && (
          <p className={styles.error} role="alert">
            {failure.message}
          </p>
        )}
        <div className={styles.actions}>
          {failure?.settled ? (
            <Button variant="secondary" onClick={onClose}>
              Done
            </Button>
          ) : (
            <>
              <Button type="submit" variant={variant} busy={busy} disabled={!online}>
                {busy ? busyLabel : confirmLabel}
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
            </>
          )}
        </div>
      </form>
    </Dialog>
  );
}
