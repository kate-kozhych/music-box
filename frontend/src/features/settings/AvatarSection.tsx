import { useRef, useState } from "react";

import {
  useDeleteAvatarApiV1AccountAvatarDeleteMutation,
  usePutAvatarApiV1AccountAvatarPutMutation,
} from "@/api/generated/identityApi";
import type { AccountOut } from "@/api/generated/identityApi";
import { describeProblem, problemCode } from "@/api/problem";
import type { ApiError } from "@/api/problem";
import { useAppSelector } from "@/app/store";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/Button";

import { FormStatus, Section } from "./Section";
import styles from "./settings.module.css";
import { AVATAR_TYPES, avatarBody, avatarProblem } from "./settingsForms";

function uploadError(error: ApiError): string {
  const code = problemCode(error);
  if (code === "file_too_large") {
    return "That image is larger than 2 MB.";
  }
  if (code === "unsupported_media_type") {
    return "That file isn't a JPEG, PNG or WebP image.";
  }
  return describeProblem(error).title;
}

export function AvatarSection({ account }: { account: AccountOut }) {
  const online = useOnlineStatus();
  const avatarUrl = useAppSelector((state) => state.auth.user?.avatar_url ?? null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [upload, uploadState] = usePutAvatarApiV1AccountAvatarPutMutation();
  const [remove, removeState] = useDeleteAvatarApiV1AccountAvatarDeleteMutation();
  const [outcome, setOutcome] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const busy = uploadState.isLoading || removeState.isLoading;

  const onFile = async (file: File | undefined) => {
    if (file === undefined) {
      return;
    }
    const problem = avatarProblem(file);
    if (problem !== null) {
      setOutcome({ tone: "error", text: problem });
      return;
    }
    setOutcome(null);
    const result = await upload({ bodyPutAvatarApiV1AccountAvatarPut: avatarBody(file) });
    setOutcome(
      result.error === undefined
        ? { tone: "success", text: "Avatar updated." }
        : { tone: "error", text: uploadError(result.error) },
    );
  };

  return (
    <Section id="avatar" title="Avatar" description="JPEG, PNG or WebP, up to 2 MB.">
      <div className={styles.avatarRow}>
        <Avatar name={account.display_name} seed={account.id} url={avatarUrl} size="lg" />
        <div className={styles.formActions}>
          <input
            ref={inputRef}
            id="avatar-file"
            className="visually-hidden"
            type="file"
            tabIndex={-1}
            aria-label="Avatar image"
            accept={AVATAR_TYPES.join(",")}
            disabled={busy || !online}
            onChange={(event) => {
              void onFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <Button
            variant="secondary"
            busy={uploadState.isLoading}
            disabled={!online}
            onClick={() => inputRef.current?.click()}
          >
            {avatarUrl === null ? "Upload avatar" : "Replace avatar"}
          </Button>
          {avatarUrl !== null && (
            <Button
              variant="ghost"
              busy={removeState.isLoading}
              disabled={!online}
              onClick={() => {
                setOutcome(null);
                void remove().then((result) => {
                  setOutcome(
                    result.error === undefined
                      ? { tone: "success", text: "Avatar removed." }
                      : { tone: "error", text: describeProblem(result.error).title },
                  );
                });
              }}
            >
              Remove
            </Button>
          )}
        </div>
      </div>
      {outcome !== null && <FormStatus tone={outcome.tone}>{outcome.text}</FormStatus>}
    </Section>
  );
}
