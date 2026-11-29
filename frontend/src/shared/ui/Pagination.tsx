import { Link, useSearchParams } from "react-router";

import { PAGE_PARAM } from "@/shared/paths";

import styles from "./pagination.module.css";

export function Pagination({
  page,
  pageCount,
  label,
}: {
  page: number;
  pageCount: number;
  label: string;
}) {
  const [params] = useSearchParams();
  if (pageCount <= 1) {
    return null;
  }
  const hrefFor = (target: number) => {
    const next = new URLSearchParams(params);
    if (target <= 1) {
      next.delete(PAGE_PARAM);
    } else {
      next.set(PAGE_PARAM, String(target));
    }
    const query = next.toString();
    return query === "" ? "?" : `?${query}`;
  };
  return (
    <nav className={styles.pagination} aria-label={label}>
      {page > 1 ? (
        <Link className={styles.link} to={hrefFor(page - 1)} rel="prev">
          ← Previous
        </Link>
      ) : (
        <span className={styles.placeholder} aria-hidden="true" />
      )}
      <p className={styles.status} aria-live="polite">
        Page {page} of {pageCount}
      </p>
      {page < pageCount ? (
        <Link className={styles.link} to={hrefFor(page + 1)} rel="next">
          Next →
        </Link>
      ) : (
        <span className={styles.placeholder} aria-hidden="true" />
      )}
    </nav>
  );
}
