import { useId, useState } from "react";

import {
  useGetEmailPreferencesApiV1NotificationsEmailPreferencesGetQuery,
  usePutEmailPreferencesApiV1NotificationsEmailPreferencesPutMutation,
} from "@/api/generated/notificationApi";
import { describeProblem } from "@/api/problem";
import { LoadingState, QueryErrorState } from "@/shared/ui/States";

import { FormStatus, Section } from "./Section";
import styles from "./settings.module.css";

export function EmailSection() {
  const toggleId = useId();
  const { data, error, isLoading, refetch } =
    useGetEmailPreferencesApiV1NotificationsEmailPreferencesGetQuery();
  const [save, { isLoading: isSaving }] =
    usePutEmailPreferencesApiV1NotificationsEmailPreferencesPutMutation();
  const [outcome, setOutcome] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const onChange = async (enabled: boolean) => {
    setOutcome(null);
    const result = await save({ emailPreferences: { follow_email_enabled: enabled } });
    setOutcome(
      result.error === undefined
        ? {
            tone: "success",
            text: enabled ? "New-follower emails are on." : "New-follower emails are off.",
          }
        : { tone: "error", text: describeProblem(result.error).title },
    );
  };

  return (
    <Section
      id="email"
      title="Email"
      description="Emails are sent only when the operator of this musicbox has turned email on. Notifications in the app are not affected."
    >
      {isLoading ? (
        <LoadingState label="Loading your email settings" />
      ) : error !== undefined || !data ? (
        <QueryErrorState
          error={error}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <>
          <div className={`${styles.checkRow} ${styles.preferenceRow}`}>
            <input
              id={toggleId}
              type="checkbox"
              checked={data.follow_email_enabled}
              disabled={isSaving}
              onChange={(event) => void onChange(event.target.checked)}
            />
            <label htmlFor={toggleId}>Email me when someone follows me</label>
          </div>
          {outcome !== null && <FormStatus tone={outcome.tone}>{outcome.text}</FormStatus>}
        </>
      )}
    </Section>
  );
}
