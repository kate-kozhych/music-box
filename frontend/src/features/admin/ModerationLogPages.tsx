import { Link } from "react-router";

import { useModerationLogListQuery } from "@/api/generated/coreApi";
import type { ModerationAction } from "@/api/generated/coreApi";
import { useModerationLogEndpointApiV1AdminUsersModerationLogGetQuery } from "@/api/generated/identityApi";
import type { ModerationLogEntryOut } from "@/api/generated/identityApi";
import { formatShortDate } from "@/features/catalog/albumFormat";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { diaryEntryPath, postPath, profilePath, reviewPath } from "@/shared/paths";
import { CursorPages } from "@/shared/ui/CursorPages";
import type { CursorPageProps } from "@/shared/ui/CursorPages";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";

import styles from "./admin.module.css";

const LOG_PAGE_SIZE = 20;

const TARGETS: Record<string, { label: string; path?: (id: string) => string }> = {
  post: { label: "post", path: postPath },
  review: { label: "review", path: reviewPath },
  diary_entry: { label: "diary entry", path: diaryEntryPath },
  comment: { label: "comment" },
};

function ContentTarget({ entry }: { entry: ModerationAction }) {
  const target = TARGETS[entry.target_type] ?? { label: entry.target_type };
  if (target.path === undefined) {
    return <span>a {target.label}</span>;
  }
  return <Link to={target.path(entry.target_id)}>a {target.label}</Link>;
}

function When({ iso }: { iso: string }) {
  return (
    <time className={styles.rowMeta} dateTime={iso}>
      {formatShortDate(iso)}
    </time>
  );
}

function Reason({ reason }: { reason: string | null }) {
  return reason ? <p className={styles.reason}>Reason: {reason}</p> : null;
}

function ContentLogPage({ page }: { page: CursorPageProps }) {
  const { data, error, isLoading, refetch } = useModerationLogListQuery({
    limit: LOG_PAGE_SIZE,
    ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
  });
  if (isLoading) {
    return <SkeletonList rows={page.isFirst ? 5 : 2} label="Loading the content log…" />;
  }
  if (error !== undefined || data === undefined) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (page.isFirst && data.items.length === 0) {
    return (
      <EmptyState title="Nothing moderated yet" description="Hidden content will be listed here." />
    );
  }
  return (
    <>
      <ul className={styles.list}>
        {data.items.map((entry) => (
          <li key={entry.id} className={styles.logRow}>
            <p className={styles.rowTitle}>
              <span className={entry.action === "hide" ? styles.badgeDanger : styles.badge}>
                {entry.action === "hide" ? "Hidden" : "Restored"}
              </span>{" "}
              <ContentTarget entry={entry} /> by{" "}
              {entry.admin === null ? (
                "a former admin"
              ) : (
                <Link to={profilePath(entry.admin.username)}>{entry.admin.display_name}</Link>
              )}
            </p>
            <Reason reason={entry.reason} />
            <When iso={entry.created_at} />
          </li>
        ))}
      </ul>
      {page.more(data.next_cursor)}
    </>
  );
}

const ACCOUNT_ACTIONS: Record<string, string> = {
  block: "Blocked",
  unblock: "Unblocked",
  role_change: "Changed the role of",
};

function AccountLogRow({ entry }: { entry: ModerationLogEntryOut }) {
  const action = ACCOUNT_ACTIONS[entry.action] ?? entry.action;
  return (
    <li className={styles.logRow}>
      <p className={styles.rowTitle}>
        <span className={entry.action === "block" ? styles.badgeDanger : styles.badge}>
          {action}
        </span>{" "}
        <Link to={profilePath(entry.account_username)}>@{entry.account_username}</Link> by{" "}
        <Link to={profilePath(entry.admin_username)}>@{entry.admin_username}</Link>
      </p>
      <Reason reason={entry.reason} />
      <When iso={entry.created_at} />
    </li>
  );
}

function AccountLogPage({ page }: { page: CursorPageProps }) {
  const { data, error, isLoading, refetch } =
    useModerationLogEndpointApiV1AdminUsersModerationLogGetQuery({
      limit: String(LOG_PAGE_SIZE),
      ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
    });
  if (isLoading) {
    return <SkeletonList rows={page.isFirst ? 5 : 2} label="Loading the account log…" />;
  }
  if (error !== undefined || data === undefined) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (page.isFirst && data.items.length === 0) {
    return (
      <EmptyState
        title="No account actions yet"
        description="Blocks and unblocks will be listed here."
      />
    );
  }
  return (
    <>
      <ul className={styles.list}>
        {data.items.map((entry) => (
          <AccountLogRow key={entry.id} entry={entry} />
        ))}
      </ul>
      {page.more(data.next_cursor ?? null)}
    </>
  );
}

export function ContentLog() {
  useDocumentTitle("Content log · Admin");
  return (
    <section aria-labelledby="content-log" className={styles.section}>
      <h2 id="content-log" className={styles.sectionTitle}>
        Content log
      </h2>
      <p className={styles.notice}>
        Hide and restore actions on posts, reviews, comments and diary entries, newest first.
      </p>
      <CursorPages
        renderPage={(page) => <ContentLogPage page={page} />}
        moreLabel="Show older actions"
      />
    </section>
  );
}

export function AccountLog() {
  useDocumentTitle("Account log · Admin");
  return (
    <section aria-labelledby="account-log" className={styles.section}>
      <h2 id="account-log" className={styles.sectionTitle}>
        Account log
      </h2>
      <p className={styles.notice}>Block and unblock actions on user accounts, newest first.</p>
      <CursorPages
        renderPage={(page) => <AccountLogPage page={page} />}
        moreLabel="Show older actions"
      />
    </section>
  );
}
