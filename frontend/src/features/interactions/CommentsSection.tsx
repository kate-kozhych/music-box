import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router";

import {
  usePostCommentsCreateMutation,
  usePostCommentsListQuery,
  useReviewCommentsCreateMutation,
  useReviewCommentsListQuery,
} from "@/api/generated/coreApi";
import type { Comment } from "@/api/generated/coreApi";
import { describeProblem, fieldErrors, problemKind } from "@/api/problem";
import { getSessionEpoch } from "@/api/tokenStore";
import { loginPath } from "@/app/routing/returnTo";
import { useAppSelector } from "@/app/store";
import { COMMENT_MAX, codePoints, textProblem } from "@/shared/text";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button } from "@/shared/ui/Button";
import { CursorPages } from "@/shared/ui/CursorPages";
import type { CursorPageProps } from "@/shared/ui/CursorPages";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";
import { TextAreaField } from "@/shared/ui/TextField";

import { CommentItem } from "./CommentItem";
import styles from "./interactions.module.css";

export type CommentTarget = "post" | "review";

const PAGE_SIZE = 20;

function CommentsPage({
  target,
  targetId,
  page,
  onItems,
}: {
  target: CommentTarget;
  targetId: string;
  page: CursorPageProps;
  onItems: (ids: string[]) => void;
}) {
  const args = {
    targetId: encodeURIComponent(targetId),
    limit: PAGE_SIZE,
    ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
  };
  const posts = usePostCommentsListQuery(args, { skip: target !== "post" });
  const reviews = useReviewCommentsListQuery(args, { skip: target !== "review" });
  const query = target === "post" ? posts : reviews;
  const ids = query.data?.items.map((comment) => comment.id).join(",");
  useEffect(() => {
    if (ids !== undefined && ids !== "") {
      onItems(ids.split(","));
    }
  }, [ids, onItems]);

  if (query.isLoading) {
    return <SkeletonList rows={page.isFirst ? 3 : 2} label="Loading comments…" />;
  }
  if (query.error !== undefined || query.data === undefined) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }
  if (page.isFirst && query.data.items.length === 0) {
    return <EmptyState title="No comments yet" description="Start the conversation." />;
  }
  return (
    <>
      <ul className={styles.list}>
        {query.data.items.map((comment) => (
          <CommentItem key={comment.id} comment={comment} />
        ))}
      </ul>
      {page.more(query.data.next_cursor)}
    </>
  );
}

function Composer({
  target,
  targetId,
  onPosted,
}: {
  target: CommentTarget;
  targetId: string;
  onPosted: (comment: Comment) => void;
}) {
  const online = useOnlineStatus();
  const [body, setBody] = useState("");
  const [failure, setFailure] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [onPost] = usePostCommentsCreateMutation();
  const [onReview] = useReviewCommentsCreateMutation();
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
        if (busy) {
          return;
        }
        setBusy(true);
        const epoch = getSessionEpoch();
        const args = { targetId: encodeURIComponent(targetId), commentInputRequest: { body } };
        void (target === "post" ? onPost(args) : onReview(args)).then((result) => {
          setBusy(false);
          if (epoch !== getSessionEpoch()) {
            return;
          }
          if (result.error === undefined) {
            setBody("");
            onPosted(result.data);
            return;
          }
          setFailure(
            problemKind(result.error) === "not_found"
              ? "This is no longer available, so your comment wasn't posted. Your text is still here."
              : (fieldErrors(result.error).body ??
                  `${describeProblem(result.error).title}. Your text is still here.`),
          );
        });
      }}
    >
      <TextAreaField
        label="Add a comment"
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
        <Button type="submit" busy={busy} disabled={!online}>
          {busy ? "Posting…" : "Post comment"}
        </Button>
      </div>
    </form>
  );
}

export function CommentsSection({
  target,
  targetId,
  count,
}: {
  target: CommentTarget;
  targetId: string;
  count: number;
}) {
  const user = useAppSelector((state) => state.auth.user);
  const location = useLocation();
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const [posted, setPosted] = useState<Comment[]>([]);
  const onItems = useCallback((ids: string[]) => {
    setLoaded((current) => {
      if (ids.every((id) => current.has(id))) {
        return current;
      }
      return new Set([...current, ...ids]);
    });
  }, []);
  const pending = posted.filter((comment) => !loaded.has(comment.id));

  return (
    <section className={styles.comments} aria-labelledby="comments-title">
      <h2 id="comments-title" className={styles.commentsTitle}>
        Comments <span className={styles.commentMeta}>({count})</span>
      </h2>
      <CursorPages
        key={`${target}-${targetId}-${user?.id ?? "guest"}`}
        moreLabel="Show more comments"
        renderPage={(page) => (
          <CommentsPage target={target} targetId={targetId} page={page} onItems={onItems} />
        )}
      />
      {pending.length > 0 && (
        <ul className={styles.list} aria-label="Your new comments">
          {pending.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              onChanged={(next) => {
                setPosted((current) =>
                  next === null
                    ? current.filter((item) => item.id !== comment.id)
                    : current.map((item) => (item.id === comment.id ? next : item)),
                );
              }}
            />
          ))}
        </ul>
      )}
      {user === null ? (
        <p className={styles.notice}>
          <Link to={loginPath(location)}>Log in</Link> to comment.
        </p>
      ) : (
        <Composer
          key={user.id}
          target={target}
          targetId={targetId}
          onPosted={(comment) => {
            setPosted((current) => [...current, comment]);
          }}
        />
      )}
    </section>
  );
}
