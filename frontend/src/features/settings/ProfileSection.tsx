import { yupResolver } from "@hookform/resolvers/yup";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { usePatchAccountApiV1AccountPatchMutation } from "@/api/generated/identityApi";
import type { AccountOut } from "@/api/generated/identityApi";
import { describeProblem, fieldErrors } from "@/api/problem";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { TextAreaField, TextField } from "@/shared/ui/TextField";

import { FormStatus, Section } from "./Section";
import styles from "./settings.module.css";
import { profileSchema } from "./settingsForms";
import type { ProfileValues } from "./settingsForms";

export function ProfileSection({ account }: { account: AccountOut }) {
  const online = useOnlineStatus();
  const [save, { isLoading }] = usePatchAccountApiV1AccountPatchMutation();
  const [outcome, setOutcome] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: yupResolver(profileSchema),
    defaultValues: { display_name: account.display_name, bio: account.bio },
  });
  const bioLength = watch("bio").length;

  const onSubmit = handleSubmit(async (values) => {
    setOutcome(null);
    const result = await save({ profilePatch: values });
    if (result.error === undefined) {
      setOutcome({ tone: "success", text: "Profile saved." });
      return;
    }
    const serverFields = fieldErrors(result.error);
    for (const field of ["display_name", "bio"] as const) {
      const message = serverFields[field];
      if (message !== undefined) {
        setError(field, { message });
      }
    }
    setOutcome({ tone: "error", text: describeProblem(result.error).title });
  });

  return (
    <Section
      id="profile"
      title="Profile"
      description={
        <>
          Shown on your public profile. Your username <strong>@{account.username}</strong>{" "}
          can&apos;t be changed, and your email ({account.email}) is only visible to you.
        </>
      }
    >
      <form className={styles.form} onSubmit={(event) => void onSubmit(event)} noValidate>
        <TextField
          label="Display name"
          autoComplete="nickname"
          error={errors.display_name?.message}
          {...register("display_name")}
        />
        <TextAreaField
          label="Bio"
          hint={`${bioLength}/300 characters. Shown as plain text.`}
          error={errors.bio?.message}
          {...register("bio")}
        />
        <div className={styles.formActions}>
          <Button type="submit" busy={isLoading} disabled={!online}>
            {isLoading ? "Saving…" : "Save profile"}
          </Button>
          {outcome !== null && <FormStatus tone={outcome.tone}>{outcome.text}</FormStatus>}
        </div>
      </form>
    </Section>
  );
}
