import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import {
  useDiaryEntriesDestroyMutation,
  useDiaryEntriesPartialUpdateMutation,
  useDiaryEntriesRetrieveQuery,
} from "@/api/generated/coreApi";
import type { DiaryEntry } from "@/api/generated/coreApi";
import { describeProblem, problemCode, problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useAppSelector } from "@/app/store";
import { ModerationControl } from "@/features/moderation/ModerationControl";
import { HiddenBanner } from "@/features/reviews/ReviewCard";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { albumPath, profilePath } from "@/shared/paths";
import { formatRating } from "@/shared/rating";
import { Button } from "@/shared/ui/Button";
import { CoverArt } from "@/shared/ui/CoverArt";
import { Dialog } from "@/shared/ui/Dialog";
import { PageHeader } from "@/shared/ui/PageHeader";
import { LoadingState, QueryErrorState } from "@/shared/ui/States";

import { formatFullDay } from "./diaryDates";
import { diaryError } from "./diaryErrors";
import { DiaryForm } from "./DiaryForm";
import styles from "./diary.module.css";

function EditEntry({ entry }: { entry: DiaryEntry }) {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [save, { isLoading }] = useDiaryEntriesPartialUpdateMutation();
  return (
    <>
      <Button
        ref={openerRef}
        variant="secondary"
        onClick={() => {
          setFailure(null);
          setOpen(true);
        }}
      >
        Edit entry
      </Button>
      {open && (
        <Dialog
          title="Edit listen"
          description={entry.album.title}
          returnFocusTo={openerRef}
          onClose={() => {
            setOpen(false);
          }}
        >
          <DiaryForm
            mode="edit"
            initial={{
              listened_on: entry.listened_on,
              rating: entry.rating,
              note: entry.note,
              visibility: entry.visibility,
            }}
            busy={isLoading}
            serverError={failure}
            onCancel={() => {
              setOpen(false);
            }}
            onSubmit={(values) => {
              setFailure(null);
              void save({
                entryId: encodeURIComponent(entry.id),
                patchedDiaryEditRequest: values,
              }).then((result) => {
                if (result.error === undefined) {
                  setOpen(false);
                } else if (problemCode(result.error) === "content_hidden") {
                  setFailure("A moderator hid this entry, so it can't be edited.");
                } else {
                  setFailure(diaryError(result.error));
                }
              });
            }}
          />
        </Dialog>
      )}
    </>
  );
}

function DeleteEntry({ entry, username }: { entry: DiaryEntry; username: string }) {
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const [confirming, setConfirming] = useState(false);
  const [remove, { isLoading, error }] = useDiaryEntriesDestroyMutation();
  if (!confirming) {
    return (
      <Button
        variant="danger"
        onClick={() => {
          setConfirming(true);
        }}
      >
        Delete entry
      </Button>
    );
  }
  return (
    <div className={styles.confirm} role="group" aria-label="Confirm deletion">
      <p>Delete this listen from your diary? Your album rating isn't affected.</p>
      <div className={styles.actions}>
        <Button
          variant="danger"
          busy={isLoading}
          disabled={!online}
          onClick={() => {
            void remove({ entryId: encodeURIComponent(entry.id) }).then((result) => {
              if (result.error === undefined) {
                void navigate(`${profilePath(username)}/diary`, { replace: true });
              }
            });
          }}
        >
          Delete
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setConfirming(false);
          }}
        >
          Cancel
        </Button>
      </div>
      {error !== undefined && (
        <p className={styles.error} role="alert">
          {describeProblem(error).title}
        </p>
      )}
    </div>
  );
}

export function DiaryEntryPage() {
  const { entryId = "" } = useParams();
  const user = useAppSelector((state) => state.auth.user);
  const { data, error, isLoading, refetch } = useDiaryEntriesRetrieveQuery({
    entryId: encodeURIComponent(entryId),
  });
  useDocumentTitle(
    data === undefined
      ? "Diary entry"
      : `${data.user.display_name} listened to ${data.album.title}`,
  );

  if (isLoading) {
    return <LoadingState label="Loading diary entry" />;
  }
  if (problemKind(error) === "not_found") {
    return <NotFoundPage />;
  }
  if (error !== undefined || data === undefined) {
    return (
      <QueryErrorState
        heading
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  const isOwner = user !== null && user.id === data.user.user_id;
  return (
    <article className={styles.detail}>
      <PageHeader
        eyebrow={data.relisten ? "Re-listen" : "Listen"}
        title={formatFullDay(data.listened_on)}
        description={
          <>
            <Link to={profilePath(data.user.username)}>{data.user.display_name}</Link>&apos;s diary
          </>
        }
      />
      <Link to={albumPath(data.album)} className={styles.detailAlbum}>
        <CoverArt
          mbid={data.album.mbid}
          title={data.album.title}
          artistCredit={data.album.artist_credit}
          coverUrl={data.album.cover_url}
          size={96}
        />
        <span className={styles.entryText}>
          <span className={styles.entryTitle}>{data.album.title}</span>
          <span className={styles.entryMeta}>{data.album.artist_credit}</span>
        </span>
      </Link>
      <p className={styles.entryMeta}>
        <span>{data.rating === null ? "No rating" : `${formatRating(data.rating)} ★`}</span>
        {data.relisten && <span className={styles.badge}>Re-listen</span>}
        {isOwner && (
          <span className={styles.badge}>
            {data.visibility === "private" ? "Private" : "Public"}
          </span>
        )}
      </p>
      {data.hidden && <HiddenBanner reason={data.hidden_reason} />}
      {data.note !== "" && <p className={styles.detailNote}>{data.note}</p>}
      {isOwner && (
        <div className={styles.actions}>
          {!data.hidden && <EditEntry entry={data} />}
          <DeleteEntry entry={data} username={data.user.username} />
        </div>
      )}
      {data.visibility === "public" && (
        <ModerationControl
          contentType="diary-entries"
          contentId={data.id}
          hidden={data.hidden}
          label={`${data.user.display_name}'s diary entry`}
        />
      )}
    </article>
  );
}
