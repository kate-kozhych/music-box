import { yupResolver } from "@hookform/resolvers/yup";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";

import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { TextAreaField } from "@/shared/ui/TextField";

import { REVIEW_MAX, codePoints, reviewSchema } from "./reviewForms";
import type { ReviewValues } from "./reviewForms";
import styles from "./reviews.module.css";

export function ReviewForm({
  initialBody = "",
  submitLabel,
  busy,
  extra,
  onSubmit,
  serverError,
}: {
  initialBody?: string;
  submitLabel: string;
  busy: boolean;
  extra?: ReactNode;
  onSubmit: (values: ReviewValues) => Promise<void>;
  serverError?: string | undefined;
}) {
  const online = useOnlineStatus();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ReviewValues>({
    resolver: yupResolver(reviewSchema),
    defaultValues: { body: initialBody },
  });
  const length = codePoints(watch("body"));
  return (
    <form
      className={styles.form}
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
      noValidate
    >
      <TextAreaField
        label="Review"
        rows={10}
        hint={`${length}/${REVIEW_MAX} characters. Line breaks are kept; HTML is shown as text.`}
        error={errors.body?.message ?? serverError}
        {...register("body")}
      />
      {extra}
      <div className={styles.actions}>
        <Button type="submit" busy={busy} disabled={!online}>
          {busy ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
