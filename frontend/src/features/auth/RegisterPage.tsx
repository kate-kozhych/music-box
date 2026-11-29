import { yupResolver } from "@hookform/resolvers/yup";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";

import { useRegisterEndpointApiV1AuthRegisterPostMutation } from "@/api/generated/identityApi";
import { describeProblem, fieldErrors, problemCode } from "@/api/problem";
import { RETURN_PARAM, safeReturnPath } from "@/app/routing/returnTo";
import { useAppDispatch } from "@/app/store";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { TextField } from "@/shared/ui/TextField";

import { AuthCard, FormAlert } from "./AuthCard";
import styles from "./authCard.module.css";
import { registerSchema } from "./authForms";
import type { RegisterValues } from "./authForms";
import { startSession } from "./session";

const FIELDS = ["username", "display_name", "email", "password"] as const;

export function RegisterPage() {
  useDocumentTitle("Create an account");
  const dispatch = useAppDispatch();
  const online = useOnlineStatus();
  const [params] = useSearchParams();
  const next = safeReturnPath(params.get(RETURN_PARAM));
  const [registerAccount, { isLoading }] = useRegisterEndpointApiV1AuthRegisterPostMutation();
  const [failure, setFailure] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterValues>({ resolver: yupResolver(registerSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    const result = await registerAccount({ registerRequest: values });
    if (result.error === undefined) {
      startSession(dispatch, result.data);
      return;
    }
    const serverFields = fieldErrors(result.error);
    for (const field of FIELDS) {
      const message = serverFields[field];
      if (message !== undefined) {
        setError(field, { message });
      }
    }
    const code = problemCode(result.error);
    if (code === "username_taken") {
      setError("username", { message: "That username is taken." });
    } else if (code === "registration_conflict") {
      setFailure("An account with these details already exists. Try logging in.");
    } else if (Object.keys(serverFields).length === 0) {
      setFailure(describeProblem(result.error).title);
    }
  });

  const loginLink = next === "/" ? "/login" : `/login?${RETURN_PARAM}=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title="Create an account"
      footer={
        <>
          Already have an account? <Link to={loginLink}>Log in</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={(event) => void onSubmit(event)} noValidate>
        {failure !== null && <FormAlert>{failure}</FormAlert>}
        <TextField
          label="Username"
          autoComplete="username"
          hint="3–30 letters, digits or underscores. It can't be changed later."
          error={errors.username?.message}
          {...register("username")}
        />
        <TextField
          label="Display name"
          autoComplete="nickname"
          error={errors.display_name?.message}
          {...register("display_name")}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          hint="Only you can see it."
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="8–128 characters with an upper-case letter, a lower-case letter and a digit."
          error={errors.password?.message}
          {...register("password")}
        />
        <Button type="submit" block busy={isLoading} disabled={!online}>
          {isLoading ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthCard>
  );
}
