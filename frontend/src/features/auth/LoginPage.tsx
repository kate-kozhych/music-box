import { yupResolver } from "@hookform/resolvers/yup";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";

import { useLoginEndpointApiV1AuthLoginPostMutation } from "@/api/generated/identityApi";
import { describeProblem, problemCode } from "@/api/problem";
import type { ApiError } from "@/api/problem";
import { RETURN_PARAM, safeReturnPath } from "@/app/routing/returnTo";
import { useAppDispatch } from "@/app/store";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { TextField } from "@/shared/ui/TextField";

import { AuthCard, FormAlert } from "./AuthCard";
import styles from "./authCard.module.css";
import { loginSchema } from "./authForms";
import type { LoginValues } from "./authForms";
import { startSession } from "./session";

function loginErrorMessage(error: ApiError): string {
  const code = problemCode(error);
  if (code === "invalid_credentials") {
    return "That username, email or password is not right.";
  }
  if (code === "account_blocked") {
    return "This account is blocked.";
  }
  return describeProblem(error).title;
}

export function LoginPage() {
  useDocumentTitle("Log in");
  const dispatch = useAppDispatch();
  const online = useOnlineStatus();
  const [params] = useSearchParams();
  const next = safeReturnPath(params.get(RETURN_PARAM));
  const [login, { isLoading }] = useLoginEndpointApiV1AuthLoginPostMutation();
  const [failure, setFailure] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: yupResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    const result = await login({ loginRequest: values });
    if (result.error !== undefined) {
      setFailure(loginErrorMessage(result.error));
      return;
    }
    startSession(dispatch, result.data);
  });

  const registerLink =
    next === "/" ? "/register" : `/register?${RETURN_PARAM}=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title="Log in"
      footer={
        <>
          New to musicbox? <Link to={registerLink}>Create an account</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={(event) => void onSubmit(event)} noValidate>
        {failure !== null && <FormAlert>{failure}</FormAlert>}
        <TextField
          label="Username or email"
          autoComplete="username"
          error={errors.identifier?.message}
          {...register("identifier")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <Button type="submit" block busy={isLoading} disabled={!online}>
          {isLoading ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthCard>
  );
}
