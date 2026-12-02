import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import {
  useBlockEndpointApiV1AdminUsersUserIdBlockPostMutation,
  useListUsersEndpointApiV1AdminUsersGetQuery,
  useUnblockEndpointApiV1AdminUsersUserIdUnblockPostMutation,
} from "@/api/generated/identityApi";
import type { AdminUserOut } from "@/api/generated/identityApi";
import type { ApiError } from "@/api/problem";
import { getSessionEpoch } from "@/api/tokenStore";
import { useAppSelector } from "@/app/store";
import { formatShortDate } from "@/features/catalog/albumFormat";
import { REASON_MAX, ReasonDialog } from "@/features/moderation/ReasonDialog";
import type { SubmitOutcome } from "@/features/moderation/ReasonDialog";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { profilePath } from "@/shared/paths";
import { Button, ButtonLink } from "@/shared/ui/Button";
import { Pagination } from "@/shared/ui/Pagination";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";
import { SelectField, TextField } from "@/shared/ui/TextField";

import { accountActionFailure } from "./adminErrors";
import styles from "./admin.module.css";
import { USERNAME_MAX, USERS_PAGE_SIZE, queryArgs, readFilters, writeFilters } from "./userFilters";
import type { Role, Sort, Status, UserFilters } from "./userFilters";

function FilterForm({ filters }: { filters: UserFilters }) {
  const [, setParams] = useSearchParams();
  const [username, setUsername] = useState(filters.username);
  const [role, setRole] = useState<Role | "">(filters.role ?? "");
  const [status, setStatus] = useState<Status | "">(filters.status ?? "");
  const [sort, setSort] = useState<Sort>(filters.sort);
  const filtered = filters.username !== "" || filters.role !== null || filters.status !== null;
  return (
    <form
      className={styles.filters}
      role="search"
      aria-label="Filter users"
      onSubmit={(event) => {
        event.preventDefault();
        setParams(
          writeFilters({
            username: username.trim(),
            role: role === "" ? null : role,
            status: status === "" ? null : status,
            sort,
          }),
        );
      }}
    >
      <TextField
        label="Username starts with"
        type="search"
        value={username}
        maxLength={USERNAME_MAX}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => {
          setUsername(event.target.value);
        }}
      />
      <SelectField
        label="Role"
        value={role}
        onChange={(event) => {
          setRole(event.target.value as Role | "");
        }}
      >
        <option value="">Any role</option>
        <option value="USER">User</option>
        <option value="ADMIN">Admin</option>
      </SelectField>
      <SelectField
        label="Status"
        value={status}
        onChange={(event) => {
          setStatus(event.target.value as Status | "");
        }}
      >
        <option value="">Any status</option>
        <option value="active">Active</option>
        <option value="blocked">Blocked</option>
      </SelectField>
      <SelectField
        label="Sort by"
        value={sort}
        onChange={(event) => {
          setSort(event.target.value as Sort);
        }}
      >
        <option value="created_at">Newest first</option>
        <option value="username">Username A–Z</option>
      </SelectField>
      <div className={styles.filterActions}>
        <Button type="submit">Apply</Button>
        {filtered && (
          <ButtonLink to="?" variant="ghost">
            Clear filters
          </ButtonLink>
        )}
      </div>
    </form>
  );
}

type Announce = (message: string) => void;

function AccountAction({
  account,
  disabled,
  onDone,
}: {
  account: AdminUserOut;
  disabled: boolean;
  onDone: Announce;
}) {
  const online = useOnlineStatus();
  const openerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [block] = useBlockEndpointApiV1AdminUsersUserIdBlockPostMutation();
  const [unblock] = useUnblockEndpointApiV1AdminUsersUserIdUnblockPostMutation();
  const blocked = account.status === "blocked";
  const name = `@${account.username}`;
  const args = { userId: encodeURIComponent(account.id) };

  const run = async (
    send: () => Promise<{ error?: ApiError }>,
    action: "block" | "unblock",
    done: string,
  ): Promise<SubmitOutcome> => {
    const epoch = getSessionEpoch();
    const result = await send();
    if (epoch !== getSessionEpoch()) {
      return "stale";
    }
    if (result.error === undefined) {
      setOpen(false);
      onDone(done);
      return "done";
    }
    return accountActionFailure(result.error, action);
  };

  const close = () => {
    setOpen(false);
  };

  return (
    <div className={styles.rowAction}>
      <Button
        ref={openerRef}
        variant={blocked ? "secondary" : "danger"}
        disabled={!online || disabled}
        onClick={() => {
          setOpen(true);
        }}
      >
        {blocked ? "Unblock" : "Block"}
        <span className="visually-hidden"> {name}</span>
      </Button>
      {open &&
        (blocked ? (
          <ReasonDialog
            title={`Unblock ${name}?`}
            description="They can sign in again, and their content becomes visible to others again."
            confirmLabel="Unblock"
            busyLabel="Unblocking…"
            variant="primary"
            openerRef={openerRef}
            onClose={close}
            onSubmit={() => run(() => unblock(args), "unblock", `Unblocked ${name}.`)}
          />
        ) : (
          <ReasonDialog
            title={`Block ${name}?`}
            description="They are signed out everywhere and can't sign in. Their content is hidden from other users until you unblock them."
            confirmLabel="Block"
            busyLabel="Blocking…"
            reasonHint={`Required, up to ${REASON_MAX} characters. Recorded in the account log.`}
            openerRef={openerRef}
            onClose={close}
            onSubmit={(reason) =>
              run(
                () => block({ ...args, blockRequest: { reason } }),
                "block",
                `Blocked ${name}. Their sessions were ended.`,
              )
            }
          />
        ))}
    </div>
  );
}

function UserRow({
  account,
  isSelf,
  stale,
  onDone,
}: {
  account: AdminUserOut;
  isSelf: boolean;
  stale: boolean;
  onDone: Announce;
}) {
  const blocked = account.status === "blocked";
  return (
    <li className={styles.row}>
      <div className={styles.rowMain}>
        <p className={styles.rowTitle}>
          <Link to={profilePath(account.username)}>{account.display_name}</Link>{" "}
          <span className={styles.handle}>@{account.username}</span>
        </p>
        <p className={styles.rowMeta}>
          <span className={account.role === "ADMIN" ? styles.badgeAccent : styles.badge}>
            {account.role === "ADMIN" ? "Admin" : "User"}
          </span>
          <span className={blocked ? styles.badgeDanger : styles.badge}>
            {blocked ? "Blocked" : "Active"}
          </span>
          <span>
            Joined <time dateTime={account.created_at}>{formatShortDate(account.created_at)}</time>
          </span>
        </p>
      </div>
      {isSelf ? (
        <p className={styles.notice}>This is your account.</p>
      ) : (
        <AccountAction account={account} disabled={stale} onDone={onDone} />
      )}
    </li>
  );
}

export function AdminUsersPage() {
  useDocumentTitle("Users · Admin");
  const [params] = useSearchParams();
  const filters = readFilters(params);
  const selfId = useAppSelector((state) => state.auth.user?.id);
  const { data, currentData, error, isLoading, isFetching, refetch } =
    useListUsersEndpointApiV1AdminUsersGetQuery(queryArgs(filters));
  const stale = currentData === undefined && isFetching;
  const formKey = writeFilters(filters).toString();
  const pageCount = data === undefined ? 0 : Math.max(1, Math.ceil(data.total / USERS_PAGE_SIZE));
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const announce = useCallback((text: string) => {
    setNotice((current) => ({ id: (current?.id ?? 0) + 1, text }));
  }, []);
  useEffect(() => {
    if (notice !== null) {
      noticeRef.current?.focus();
    }
  }, [notice]);

  return (
    <section aria-labelledby="admin-users" className={styles.section}>
      <h2 id="admin-users" className={styles.sectionTitle}>
        Users
      </h2>
      <FilterForm key={formKey} filters={filters} />
      <p ref={noticeRef} className={styles.pageNotice} tabIndex={-1}>
        {notice?.text}
      </p>
      {isLoading || (stale && (data?.items.length ?? 0) === 0) ? (
        <SkeletonList rows={5} label="Loading users…" />
      ) : error !== undefined || data === undefined ? (
        <QueryErrorState
          error={error}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : data.total === 0 ? (
        <EmptyState
          title="No matching users"
          description="Try a shorter username prefix or clear the filters."
        />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="This page is empty"
          description={`There are ${data.total} matching users on ${pageCount} pages.`}
          action={
            <ButtonLink to={`?${pageParams(params, pageCount)}`}>Go to the last page</ButtonLink>
          }
        />
      ) : (
        <>
          <p className={styles.count}>
            {stale
              ? "Loading results for these filters… The list below is from your previous view."
              : `${data.total === 1 ? "1 user" : `${data.total} users`}${isFetching ? " · updating…" : ""}`}
          </p>
          <ul
            className={stale ? `${styles.list} ${styles.stale}` : styles.list}
            aria-label="Users"
            aria-busy={stale || undefined}
          >
            {data.items.map((account) => (
              <UserRow
                key={account.id}
                account={account}
                isSelf={account.id === selfId}
                stale={stale}
                onDone={announce}
              />
            ))}
          </ul>
          <Pagination page={filters.page} pageCount={pageCount} label="User pages" />
        </>
      )}
    </section>
  );
}

function pageParams(params: URLSearchParams, page: number): string {
  const next = new URLSearchParams(params);
  next.set("page", String(page));
  return next.toString();
}
