import { useId, useState } from "react";

import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { TextAreaField } from "@/shared/ui/TextField";

import { AlbumPicker } from "./AlbumPicker";
import type { PickedAlbum } from "./AlbumPicker";
import { POST_MAX, codePoints, textProblem } from "@/shared/text";
import styles from "./posts.module.css";

export type PostDraft = { body: string; album: PickedAlbum | null };

type FieldErrors = {
  body?: string | undefined;
  album?: string | undefined;
  form?: string | undefined;
};

export type ComposerResult =
  { ok: true } | { ok: false; body?: string; album?: string; form?: string };

export function PostComposer({
  initial = { body: "", album: null },
  submitLabel,
  label = "What are you listening to?",
  clearOnSuccess = false,
  onSubmit,
  onCancel,
}: {
  initial?: PostDraft;
  submitLabel: string;
  label?: string;
  clearOnSuccess?: boolean;
  onSubmit: (draft: PostDraft) => Promise<ComposerResult>;
  onCancel?: () => void;
}) {
  const online = useOnlineStatus();
  const formId = useId();
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const localProblem = textProblem(draft.body, POST_MAX, "Write something before posting.");
  const bodyError = errors.body ?? (touched ? (localProblem ?? undefined) : undefined);

  return (
    <form
      id={formId}
      className={styles.composer}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (busy || localProblem !== null) {
          return;
        }
        setBusy(true);
        setErrors({});
        void onSubmit(draft).then((result) => {
          setBusy(false);
          if (result.ok) {
            if (clearOnSuccess) {
              setDraft({ body: "", album: null });
              setTouched(false);
            }
            return;
          }
          setErrors({
            ...(result.body === undefined ? {} : { body: result.body }),
            ...(result.album === undefined ? {} : { album: result.album }),
            ...(result.form === undefined ? {} : { form: result.form }),
          });
        });
      }}
    >
      <TextAreaField
        label={label}
        rows={4}
        value={draft.body}
        hint={`${codePoints(draft.body)}/${POST_MAX} characters. Links are shown as plain text.`}
        error={bodyError}
        onChange={(event) => {
          setDraft({ ...draft, body: event.target.value });
          setErrors({ ...errors, body: undefined });
        }}
      />
      <AlbumPicker
        value={draft.album}
        error={errors.album}
        onChange={(album) => {
          setDraft({ ...draft, album });
          setErrors({ ...errors, album: undefined });
        }}
      />
      {errors.form !== undefined && (
        <p className={styles.error} role="alert">
          {errors.form}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" busy={busy} disabled={!online}>
          {busy ? "Saving…" : submitLabel}
        </Button>
        {onCancel !== undefined && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
