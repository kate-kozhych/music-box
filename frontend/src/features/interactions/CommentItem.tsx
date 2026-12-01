import { useState } from "react";
import { Link } from "react-router";

import {
  useCommentsDestroyMutation,
  useCommentsPartialUpdateMutation,
} from "@/api/generated/coreApi";
import type { Comment } from "@/api/generated/coreApi";
import { describeProblem, problemCode, problemKind } from "@/api/problem";
import { useAppSelector } from "@/app/store";
import { formatShortDate } from "@/features/catalog/albumFormat";
import { COMMENT_MAX, codePoints, textProblem } from "@/shared/text";
import { ModerationControl } from "@/features/moderation/ModerationControl";
import { HiddenBanner } from "@/features/reviews/ReviewCard";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { profilePath } from "@/shared/paths";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/Button";
import { TextAreaField } from "@/shared/ui/TextField";

import styles from "./interactions.module.css";
import { LikeButton } from "./LikeButton";

function editFailure(error: Parameters<typeof describeProblem>[0]): string {
  if (problemCode(error) === "content_hidden") {
    return "A moderator hid this comment, so it can't be edited.";
  }
  if (problemKind(error) === "not_found") {
    return "This comment is no longer available.";
  }
  return `${describeProblem(error).title}. Your text is still here.`;
}

function EditForm({
  comment,
  onDone,
}: {
  comment: Comment;
  onDone: (saved: Comment | null) => void;
}) {
  const online = useOnlineStatus();
  const [body, setBody] = useState(comment.body);
  const [failure, setFailure] = useState<string | undefined>(undefined);
  const [save, { isLoading }] = useCommentsPartialUpdateMutation();
  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const problem = textProblem(body, COMMENT_MAX, "A comment can't be empty.");
        if (problem !== null) {
          setFailure(problem);
          return;
        }
        if (isLoading) {
          return;
        }
        void save({
          commentId: encodeURIComponent(comment.id),
          patchedCommentInputRequest: { body },
        }).then((result) => {
          if (result.error === undefined) {
            onDone(result.data);
          } else {
            setFailure(editFailure(result.error));
          }
        });
      }}
    >
      <TextAreaField
        label="Edit comment"
        rows={3}
        value={body}
        hint={`${codePoints(body)}/${COMMENT_MAX} characters.`}
        error={failure}
        onChange={(event) => {
          setBody(event.target.value);
          setFailure(undefined);
        }}
      />
      <div className={styles.commentActions}>
        <Button type="submit" busy={isLoading} disabled={!online}>
          Save
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            onDone(null);
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

function DeleteControl({ commentId, onDeleted }: { commentId: string; onDeleted: () => void }) {
  const online = useOnlineStatus();
  const [confirming, setConfirming] = useState(false);
  const [remove, { isLoading, error }] = useCommentsDestroyMutation();
  if (!confirming) {
    return (
      <Button
        variant="ghost"
        onClick={() => {
          setConfirming(true);
        }}
      >
        Delete
      </Button>
    );
  }
  return (
    <span className={styles.commentActions} role="group" aria-label="Confirm deletion">
      <span className={styles.notice}>Delete this comment?</span>
      <Button
        variant="danger"
        busy={isLoading}
        disabled={!online}
        onClick={() => {
          void remove({ commentId: encodeURIComponent(commentId) }).then((result) => {
            if (result.error === undefined) {
              onDeleted();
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
      {error !== undefined && (
        <span className={styles.error} role="alert">
          {problemKind(error) === "not_found"
            ? "This comment was already removed."
            : describeProblem(error).title}
        </span>
      )}
    </span>
  );
}

export function CommentItem({
  comment,
  onChanged,
}: {
  comment: Comment;
  onChanged?: (next: Comment | null) => void;
}) {
  const user = useAppSelector((state) => state.auth.user);
  const [editing, setEditing] = useState(false);
  if (comment.deleted || comment.author === null) {
    return (
      <li className={styles.comment}>
        <p className={styles.deleted}>[deleted]</p>
      </li>
    );
  }
  const author = comment.author;
  const isAuthor = user?.id === author.user_id;
  return (
    <li className={styles.comment}>
      <div className={styles.commentHead}>
        <Avatar
          name={author.display_name}
          seed={author.user_id}
          url={author.avatar_url}
          size="xs"
          decorative
        />
        <Link to={profilePath(author.username)} className={styles.commentAuthor}>
          {author.display_name}
        </Link>
        <span className={styles.commentMeta}>
          <time dateTime={comment.created_at}>{formatShortDate(comment.created_at)}</time>
          {comment.edited && " · edited"}
        </span>
      </div>
      {comment.hidden && <HiddenBanner reason={comment.hidden_reason} />}
      {editing ? (
        <EditForm
          comment={comment}
          onDone={(saved) => {
            setEditing(false);
            if (saved !== null) {
              onChanged?.(saved);
            }
          }}
        />
      ) : (
        <p className={styles.commentBody}>{comment.body}</p>
      )}
      {!editing && (
        <div className={styles.commentActions}>
          <LikeButton
            target="comment"
            targetId={comment.id}
            liked={comment.liked_by_me}
            count={comment.like_count}
            label={`${author.display_name}'s comment`}
          />
          {isAuthor && !comment.hidden && (
            <Button
              variant="ghost"
              onClick={() => {
                setEditing(true);
              }}
            >
              Edit<span className="visually-hidden"> your comment</span>
            </Button>
          )}
          <ModerationControl
            contentType="comments"
            contentId={comment.id}
            hidden={comment.hidden}
            label={`${author.display_name}'s comment`}
          />
          {isAuthor && (
            <DeleteControl
              commentId={comment.id}
              onDeleted={() => {
                onChanged?.(null);
              }}
            />
          )}
        </div>
      )}
    </li>
  );
}
