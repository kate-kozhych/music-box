import { yupResolver } from "@hookform/resolvers/yup";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";

import { useDeleteMyAccountApiV1AccountDeleteMutation } from "@/api/generated/identityApi";
import { describeProblem, problemCode } from "@/api/problem";
import { forgetSession } from "@/features/auth/session";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { TextField } from "@/shared/ui/TextField";

import { FormStatus, Section } from "./Section";
import styles from "./settings.module.css";
import { deleteSchema } from "./settingsForms";
import type { DeleteValues } from "./settingsForms";

export function DeleteAccountSection({ isAdmin }: { isAdmin: boolean }) {
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const confirmId = useId();
  const [deleteAccount, { isLoading }] = useDeleteMyAccountApiV1AccountDeleteMutation();
  const [failure, setFailure] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<DeleteValues>({
    resolver: yupResolver(deleteSchema),
    defaultValues: { password: "", confirm: false },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setFailure(null);
    const result = await deleteAccount({ accountDeleteRequest: { password } });
    if (result.error === undefined) {
      await navigate("/", { replace: true, flushSync: true });
      forgetSession();
      return;
    }
    const code = problemCode(result.error);
    if (code === "invalid_current_password" || code === "invalid_credentials") {
      setError("password", { message: "That password isn't right." });
    } else if (code === "last_admin") {
      setFailure("You're the last active admin, so this account can't be deleted.");
    } else {
      setFailure(describeProblem(result.error).title);
    }
  });

  return (
    <Section
      id="delete"
      title="Delete account"
      tone="danger"
      description={
        <>
          Permanently deletes your account with your ratings, reviews, diary, posts, comments, likes
          and follows. This can&apos;t be undone.
          {isAdmin && " The last active admin can't be deleted."}
        </>
      }
    >
      <form className={styles.form} onSubmit={(event) => void onSubmit(event)} noValidate>
        {failure !== null && <FormStatus tone="error">{failure}</FormStatus>}
        <TextField
          label="Confirm with your password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <div className={styles.checkRow}>
          <input
            id={confirmId}
            type="checkbox"
            aria-invalid={errors.confirm === undefined ? undefined : true}
            aria-describedby={errors.confirm === undefined ? undefined : `${confirmId}-error`}
            {...register("confirm")}
          />
          <label htmlFor={confirmId}>
            I understand my account and everything I posted will be deleted.
          </label>
        </div>
        {errors.confirm !== undefined && (
          <p id={`${confirmId}-error`} className={styles.fieldError}>
            {errors.confirm.message}
          </p>
        )}
        <div className={styles.formActions}>
          <Button type="submit" variant="danger" busy={isLoading} disabled={!online}>
            {isLoading ? "Deleting…" : "Delete my account"}
          </Button>
        </div>
      </form>
    </Section>
  );
}
