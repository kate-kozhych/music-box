import { yupResolver } from "@hookform/resolvers/yup";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { usePostPasswordApiV1AccountPasswordPostMutation } from "@/api/generated/identityApi";
import { describeProblem, fieldErrors, problemCode } from "@/api/problem";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { TextField } from "@/shared/ui/TextField";

import { FormStatus, Section } from "./Section";
import styles from "./settings.module.css";
import { passwordSchema } from "./settingsForms";
import type { PasswordValues } from "./settingsForms";

export function PasswordSection() {
  const online = useOnlineStatus();
  const [change, { isLoading }] = usePostPasswordApiV1AccountPasswordPostMutation();
  const [outcome, setOutcome] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: yupResolver(passwordSchema) });

  const onSubmit = handleSubmit(async ({ current_password, new_password }) => {
    setOutcome(null);
    const result = await change({ passwordChangeRequest: { current_password, new_password } });
    if (result.error === undefined) {
      reset();
      setOutcome({
        tone: "success",
        text: "Password changed. Your other sessions were signed out.",
      });
      return;
    }
    if (problemCode(result.error) === "invalid_current_password") {
      setError("current_password", { message: "That isn't your current password." });
      return;
    }
    const message = fieldErrors(result.error).new_password;
    if (message !== undefined) {
      setError("new_password", { message });
      return;
    }
    setOutcome({ tone: "error", text: describeProblem(result.error).title });
  });

  return (
    <Section
      id="password"
      title="Password"
      description="Changing it signs out your other devices; this one stays signed in."
    >
      <form className={styles.form} onSubmit={(event) => void onSubmit(event)} noValidate>
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          error={errors.current_password?.message}
          {...register("current_password")}
        />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="8–128 characters with an upper-case letter, a lower-case letter and a digit."
          error={errors.new_password?.message}
          {...register("new_password")}
        />
        <TextField
          label="Repeat new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm_password?.message}
          {...register("confirm_password")}
        />
        <div className={styles.formActions}>
          <Button type="submit" busy={isLoading} disabled={!online}>
            {isLoading ? "Changing…" : "Change password"}
          </Button>
          {outcome !== null && <FormStatus tone={outcome.tone}>{outcome.text}</FormStatus>}
        </div>
      </form>
    </Section>
  );
}
