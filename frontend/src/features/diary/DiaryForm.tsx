import { useId, useState } from "react";

import type { VisibilityEnum } from "@/api/generated/coreApi";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { formatRating } from "@/shared/rating";
import { Button } from "@/shared/ui/Button";
import { StarRating } from "@/shared/ui/StarRating";
import { TextAreaField, TextField } from "@/shared/ui/TextField";

import { EARLIEST_DAY, dayProblem, localToday } from "./diaryDates";
import styles from "./diary.module.css";

export const NOTE_MAX = 1000;

export type DiaryValues = {
  listened_on: string;
  rating: number | null;
  note: string;
  visibility: VisibilityEnum;
};

export function DiaryForm({
  mode,
  initial,
  currentAlbumRating,
  busy,
  serverError,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit";
  initial: DiaryValues;
  currentAlbumRating?: number | null;
  busy: boolean;
  serverError?: string | null;
  onSubmit: (values: DiaryValues) => void;
  onCancel: () => void;
}) {
  const online = useOnlineStatus();
  const visibilityName = useId();
  const ratingHintId = useId();
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState(false);
  const today = localToday();
  const dateError = touched ? dayProblem(values.listened_on, today) : null;
  const noteLength = [...values.note].length;
  const noteError = noteLength > NOTE_MAX ? `Use at most ${NOTE_MAX} characters.` : undefined;
  const privateWithRating =
    mode === "create" && values.visibility === "private" && values.rating !== null;

  const ratingHint =
    mode === "edit"
      ? "Changing this listen's rating doesn't change your album rating."
      : values.rating !== null
        ? `Logging with a rating also sets your album rating to ${formatRating(values.rating)}.`
        : currentAlbumRating === null || currentAlbumRating === undefined
          ? "Optional."
          : `Optional. Your album rating stays ${formatRating(currentAlbumRating)}.`;

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (dayProblem(values.listened_on, today) !== null || noteError !== undefined) {
          return;
        }
        onSubmit({ ...values, note: values.note.trim() === "" ? "" : values.note });
      }}
    >
      <TextField
        label="Listened on"
        type="date"
        min={EARLIEST_DAY}
        max={today}
        required
        value={values.listened_on}
        error={dateError ?? undefined}
        onChange={(event) => {
          setValues({ ...values, listened_on: event.target.value });
        }}
      />
      <div>
        <StarRating
          label="Rating"
          value={values.rating}
          clearLabel="No rating"
          describedBy={ratingHintId}
          onChange={(rating) => {
            setValues({ ...values, rating });
          }}
        />
        <p id={ratingHintId} className={styles.hint}>
          {ratingHint}
        </p>
      </div>
      <TextAreaField
        label="Note"
        rows={4}
        value={values.note}
        hint={`${noteLength}/${NOTE_MAX} characters. Optional.`}
        error={noteError}
        onChange={(event) => {
          setValues({ ...values, note: event.target.value });
        }}
      />
      <fieldset className={styles.visibility}>
        <legend className={styles.legend}>Who can see this listen</legend>
        {(["public", "private"] as const).map((option) => (
          <label key={option} className={styles.choice}>
            <input
              type="radio"
              name={visibilityName}
              value={option}
              checked={values.visibility === option}
              onChange={() => {
                setValues({ ...values, visibility: option });
              }}
            />
            {option === "public" ? "Public — on your profile and in feeds" : "Private — only you"}
          </label>
        ))}
      </fieldset>
      {privateWithRating && (
        <p className={styles.warning} role="note">
          This listen stays private, but your album rating of {formatRating(values.rating ?? 0)} is
          public.
        </p>
      )}
      {serverError !== null && serverError !== undefined && (
        <p className={styles.error} role="alert">
          {serverError}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" busy={busy} disabled={!online}>
          {busy ? "Saving…" : mode === "create" ? "Log listen" : "Save changes"}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
