import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { useUserDiaryListQuery } from "@/api/generated/coreApi";
import type { DiaryEntry } from "@/api/generated/coreApi";
import { albumPath, diaryEntryPath } from "@/shared/paths";
import { formatRating } from "@/shared/rating";
import { CoverArt } from "@/shared/ui/CoverArt";
import { CursorPages } from "@/shared/ui/CursorPages";
import type { CursorPageProps } from "@/shared/ui/CursorPages";
import { EmptyState, QueryErrorState, SkeletonList } from "@/shared/ui/States";

import {
  EARLIEST_YEAR,
  YEAR_PARAM,
  formatDay,
  formatMonth,
  monthKey,
  parseYear,
} from "./diaryDates";
import styles from "./diary.module.css";

const DIARY_PAGE_SIZE = 30;

function Entry({ entry, isOwner }: { entry: DiaryEntry; isOwner: boolean }) {
  return (
    <li className={styles.entry}>
      <time className={styles.day} dateTime={entry.listened_on}>
        {formatDay(entry.listened_on)}
      </time>
      <Link to={albumPath(entry.album)} tabIndex={-1} aria-hidden="true">
        <CoverArt
          mbid={entry.album.mbid}
          title={entry.album.title}
          artistCredit={entry.album.artist_credit}
          coverUrl={entry.album.cover_url}
          size={56}
        />
      </Link>
      <div className={styles.entryText}>
        <Link to={diaryEntryPath(entry.id)} className={styles.entryTitle}>
          {entry.album.title}
          <span className="visually-hidden">, listened {formatDay(entry.listened_on)}</span>
        </Link>
        <span className={styles.entryMeta}>
          <span>{entry.album.artist_credit}</span>
          <span>{entry.rating === null ? "No rating" : `${formatRating(entry.rating)} ★`}</span>
          {entry.relisten && <span className={styles.badge}>Re-listen</span>}
          {isOwner && entry.visibility === "private" && (
            <span className={styles.badge}>Private</span>
          )}
          {entry.hidden && <span className={styles.badge}>Hidden</span>}
        </span>
        {entry.note !== "" && (
          <p className={styles.note}>
            {entry.note}
            {entry.truncated && "…"}
          </p>
        )}
      </div>
    </li>
  );
}

function groupByMonth(entries: DiaryEntry[]): { month: string; entries: DiaryEntry[] }[] {
  const groups: { month: string; entries: DiaryEntry[] }[] = [];
  for (const entry of entries) {
    const month = monthKey(entry.listened_on);
    const last = groups[groups.length - 1];
    if (last?.month === month) {
      last.entries.push(entry);
    } else {
      groups.push({ month, entries: [entry] });
    }
  }
  return groups;
}

function DiaryPage({
  username,
  year,
  isOwner,
  page,
  previousMonth,
  onLastMonth,
}: {
  username: string;
  year: number | null;
  isOwner: boolean;
  page: CursorPageProps;
  previousMonth: string | undefined;
  onLastMonth: (index: number, month: string) => void;
}) {
  const args = {
    username: encodeURIComponent(username),
    limit: DIARY_PAGE_SIZE,
    ...(year === null ? {} : { year }),
    ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
  };
  const { data, error, isLoading, refetch } = useUserDiaryListQuery(args);
  const lastMonth = data?.items.at(-1);
  const lastKey = lastMonth === undefined ? undefined : monthKey(lastMonth.listened_on);
  const { index } = page;

  useEffect(() => {
    if (lastKey !== undefined) {
      onLastMonth(index, lastKey);
    }
  }, [index, lastKey, onLastMonth]);

  if (isLoading) {
    return <SkeletonList rows={page.isFirst ? 5 : 2} label="Loading diary…" />;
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
        title={year === null ? "No listens logged yet" : `No listens logged in ${year}`}
        description={
          isOwner
            ? "Search albums to start your diary, then use Log a listen on an album page."
            : "Listens this person logs publicly appear here."
        }
        action={isOwner ? <Link to="/search">Search albums</Link> : undefined}
      />
    );
  }
  return (
    <>
      {groupByMonth(data.items).map((group, groupIndex) => (
        <section key={`${group.month}-${groupIndex}`} aria-label={formatMonth(`${group.month}-01`)}>
          {(groupIndex > 0 || group.month !== previousMonth) && (
            <h3 className={styles.month}>{formatMonth(`${group.month}-01`)}</h3>
          )}
          <ul className={styles.list}>
            {group.entries.map((entry) => (
              <Entry key={entry.id} entry={entry} isOwner={isOwner} />
            ))}
          </ul>
        </section>
      ))}
      {page.more(data.next_cursor)}
    </>
  );
}

function YearFilter({ year, currentYear }: { year: number | null; currentYear: number }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const years = Array.from({ length: 10 }, (_, offset) => currentYear - offset);
  if (year !== null && !years.includes(year)) {
    years.push(year);
  }
  const hrefFor = (target: number | null) => {
    const next = new URLSearchParams(params);
    if (target === null) {
      next.delete(YEAR_PARAM);
    } else {
      next.set(YEAR_PARAM, String(target));
    }
    const query = next.toString();
    return query === "" ? "?" : `?${query}`;
  };
  return (
    <div className={styles.filters}>
      <label className={styles.filterLabel} htmlFor="diary-year">
        Year
      </label>
      <select
        id="diary-year"
        className={styles.select}
        value={year === null ? "" : String(year)}
        onChange={(event) => {
          void navigate(hrefFor(event.target.value === "" ? null : Number(event.target.value)));
        }}
      >
        <option value="">All years</option>
        {years.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {year !== null && (
        <>
          {year > EARLIEST_YEAR && <Link to={hrefFor(year - 1)}>← {year - 1}</Link>}
          {year < currentYear && <Link to={hrefFor(year + 1)}>{year + 1} →</Link>}
        </>
      )}
    </div>
  );
}

function DiaryPages({
  username,
  year,
  isOwner,
}: {
  username: string;
  year: number | null;
  isOwner: boolean;
}) {
  const [lastMonths, setLastMonths] = useState<Record<number, string>>({});
  const onLastMonth = useCallback((index: number, month: string) => {
    setLastMonths((current) =>
      current[index] === month ? current : { ...current, [index]: month },
    );
  }, []);
  return (
    <CursorPages
      moreLabel="Show earlier listens"
      renderPage={(page) => (
        <DiaryPage
          username={username}
          year={year}
          isOwner={isOwner}
          page={page}
          previousMonth={page.index === 0 ? undefined : lastMonths[page.index - 1]}
          onLastMonth={onLastMonth}
        />
      )}
    />
  );
}

export function DiaryList({ username, isOwner }: { username: string; isOwner: boolean }) {
  const [params] = useSearchParams();
  const currentYear = new Date().getFullYear();
  const year = parseYear(params.get(YEAR_PARAM), currentYear);
  return (
    <>
      <YearFilter year={year} currentYear={currentYear} />
      <DiaryPages
        key={`${username}-${year ?? "all"}`}
        username={username}
        year={year}
        isOwner={isOwner}
      />
    </>
  );
}
