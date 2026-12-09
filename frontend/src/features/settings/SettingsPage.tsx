import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useGetAccountApiV1AccountGetQuery } from "@/api/generated/identityApi";
import { PageHeader } from "@/shared/ui/PageHeader";
import { LoadingState, QueryErrorState } from "@/shared/ui/States";

import { AvatarSection } from "./AvatarSection";
import { DeleteAccountSection } from "./DeleteAccountSection";
import { EmailSection } from "./EmailSection";
import { PasswordSection } from "./PasswordSection";
import { ProfileSection } from "./ProfileSection";
import styles from "./settings.module.css";

export function SettingsPage() {
  useDocumentTitle("Settings");
  const { data, error, isLoading, refetch } = useGetAccountApiV1AccountGetQuery();

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your profile, avatar, password, email and account. Favourite albums and artists come later."
      />
      {isLoading ? (
        <LoadingState label="Loading your account" />
      ) : error !== undefined || !data ? (
        <QueryErrorState
          error={error}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <div className={styles.sections}>
          <ProfileSection account={data} />
          <AvatarSection account={data} />
          <PasswordSection />
          <EmailSection />
          <DeleteAccountSection isAdmin={data.role === "ADMIN"} />
        </div>
      )}
    </>
  );
}
