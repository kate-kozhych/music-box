import { useRef, useState } from "react";
import { Link } from "react-router";

import { useDiaryEntriesCreateMutation } from "@/api/generated/coreApi";
import type { DiaryEntry } from "@/api/generated/coreApi";
import { diaryEntryPath } from "@/shared/paths";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";

import { localToday } from "./diaryDates";
import { diaryError } from "./diaryErrors";
import { DiaryForm } from "./DiaryForm";
import styles from "./diary.module.css";

export function LogListenButton({
  albumId,
  albumTitle,
  currentAlbumRating,
}: {
  albumId: string;
  albumTitle: string;
  currentAlbumRating: number | null;
}) {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const [logged, setLogged] = useState<DiaryEntry | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [create, { isLoading }] = useDiaryEntriesCreateMutation();

  return (
    <div className={styles.actions}>
      <Button
        ref={openerRef}
        variant="secondary"
        onClick={() => {
          setFailure(null);
          setLogged(null);
          setOpen(true);
        }}
      >
        Log a listen
      </Button>
      {logged !== null && (
        <p className={styles.success} role="status">
          Logged{logged.relisten ? " as a re-listen" : ""}.{" "}
          <Link to={diaryEntryPath(logged.id)}>View entry</Link>
        </p>
      )}
      {open && (
        <Dialog
          title="Log a listen"
          description={albumTitle}
          returnFocusTo={openerRef}
          onClose={() => {
            setOpen(false);
          }}
        >
          <DiaryForm
            mode="create"
            initial={{ listened_on: localToday(), rating: null, note: "", visibility: "public" }}
            currentAlbumRating={currentAlbumRating}
            busy={isLoading}
            serverError={failure}
            onCancel={() => {
              setOpen(false);
            }}
            onSubmit={(values) => {
              setFailure(null);
              void create({
                diaryCreateRequest: {
                  album_id: albumId,
                  listened_on: values.listened_on,
                  rating: values.rating,
                  note: values.note,
                  visibility: values.visibility,
                },
              }).then((result) => {
                if (result.error === undefined) {
                  setLogged(result.data);
                  setOpen(false);
                } else {
                  setFailure(diaryError(result.error));
                }
              });
            }}
          />
        </Dialog>
      )}
    </div>
  );
}
