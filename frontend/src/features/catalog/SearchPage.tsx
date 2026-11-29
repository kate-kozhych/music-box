import { useEffect, useId, useState } from "react";
import { useSearchParams } from "react-router";

import { useAlbumsSearchQuery } from "@/api/generated/coreApi";
import type { AlbumSearchPage } from "@/api/generated/coreApi";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { PAGE_PARAM, QUERY_PARAM, parsePage } from "@/shared/paths";
import { AlbumCard, AlbumGrid } from "@/shared/ui/AlbumCard";
import { ButtonLink } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Pagination } from "@/shared/ui/Pagination";
import { DegradedNotice, EmptyState, QueryErrorState, SkeletonGrid } from "@/shared/ui/States";

import { CatalogAttribution } from "./CatalogAttribution";
import styles from "./search.module.css";

export const SEARCH_PAGE_SIZE = 20;
export const SEARCH_DEBOUNCE_MS = 350;
export const MIN_QUERY = 2;
export const MAX_QUERY = 100;

function queryProblem(query: string): string | null {
  if (query.length === 0) {
    return null;
  }
  if (query.length < MIN_QUERY) {
    return `Type at least ${MIN_QUERY} characters.`;
  }
  if (query.length > MAX_QUERY) {
    return `Use at most ${MAX_QUERY} characters.`;
  }
  return null;
}

function SearchResults({ query, page }: { query: string; page: number }) {
  const online = useOnlineStatus();
  const { currentData, error, isFetching, refetch } = useAlbumsSearchQuery({
    q: query,
    page,
    size: SEARCH_PAGE_SIZE,
  });
  const data: AlbumSearchPage | undefined = currentData;

  if (error !== undefined) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (data === undefined) {
    return <SkeletonGrid items={8} label={`Searching for “${query}”…`} />;
  }
  const pageCount = Math.ceil(data.total / SEARCH_PAGE_SIZE);
  const offline = data.external_status === "offline";
  return (
    <>
      {data.external_status === "unavailable" && (
        <DegradedNotice>
          Some results may be missing: MusicBrainz isn&apos;t reachable right now, so only albums
          already in musicbox are shown.
        </DegradedNotice>
      )}
      {!online && (
        <DegradedNotice>You&apos;re offline. These are the last results we loaded.</DegradedNotice>
      )}
      {data.items.length === 0 ? (
        page > 1 && data.total > 0 ? (
          <EmptyState
            title="No results on this page"
            description="This page is past the last result."
            action={
              <ButtonLink to={`?${QUERY_PARAM}=${encodeURIComponent(query)}`}>
                First page
              </ButtonLink>
            }
          />
        ) : (
          <EmptyState
            title={offline ? "Not found in the local catalog (offline mode)" : "No albums found"}
            description={
              offline
                ? "musicbox is running without MusicBrainz, so only the bundled catalog is searched."
                : "Check the spelling, or try the artist name or a shorter title."
            }
          />
        )
      ) : (
        <div aria-busy={isFetching}>
          <p className={styles.count} role="status">
            {data.total === 1 ? "1 album" : `${data.total} albums`} for “{query}”
          </p>
          <AlbumGrid label={`Results for ${query}`}>
            {data.items.map((album) => (
              <li key={album.mbid}>
                <AlbumCard album={album} />
              </li>
            ))}
          </AlbumGrid>
        </div>
      )}
      <Pagination page={page} pageCount={pageCount} label="Search result pages" />
      <CatalogAttribution attribution={data.attribution} />
    </>
  );
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const urlQuery = (params.get(QUERY_PARAM) ?? "").trim();
  const page = parsePage(params.get(PAGE_PARAM));
  const [draft, setDraft] = useState(params.get(QUERY_PARAM) ?? "");
  const [typedQuery, setTypedQuery] = useState(urlQuery);
  const inputId = useId();
  const problemId = `${inputId}-problem`;
  useDocumentTitle(urlQuery === "" ? "Search" : `Search: ${urlQuery}`);

  useEffect(() => {
    setDraft((current) => (current.trim() === urlQuery ? current : urlQuery));
    setTypedQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    const next = draft.trim();
    if (next === urlQuery) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setTypedQuery(next);
      setParams(next === "" ? {} : { [QUERY_PARAM]: next }, { replace: true });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [draft, urlQuery, setParams]);

  const problem = queryProblem(typedQuery);
  const searchable = urlQuery !== "" && queryProblem(urlQuery) === null;

  return (
    <>
      <PageHeader
        title="Search"
        description="Find albums and EPs by title or artist. Singles and compilations aren't listed."
      />
      <form
        role="search"
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          const next = draft.trim();
          setTypedQuery(next);
          setParams(next === "" ? {} : { [QUERY_PARAM]: next });
        }}
      >
        <label htmlFor={inputId} className={styles.label}>
          Album or artist
        </label>
        <div className={styles.inputRow}>
          <input
            id={inputId}
            className={styles.input}
            type="search"
            name={QUERY_PARAM}
            value={draft}
            maxLength={MAX_QUERY}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={problem === null ? undefined : true}
            aria-describedby={problem === null ? undefined : problemId}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
          <button type="submit" className={styles.submit}>
            Search
          </button>
        </div>
        {problem !== null && (
          <p id={problemId} className={styles.problem}>
            {problem}
          </p>
        )}
      </form>
      <section className={styles.results} aria-labelledby="search-results-title">
        <h2 id="search-results-title" className="visually-hidden">
          Search results
        </h2>
        {searchable ? (
          <SearchResults key={`${urlQuery}-${page}`} query={urlQuery} page={page} />
        ) : (
          urlQuery === "" && (
            <EmptyState
              title="Search the catalog"
              description="Try an album title such as “Kid A” or an artist such as “Burial”."
            />
          )
        )}
      </section>
    </>
  );
}
