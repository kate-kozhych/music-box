import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { describeProblem, isRetryable } from "@/api/problem";
import type { ApiError } from "@/api/problem";

import { Button } from "./Button";
import styles from "./states.module.css";

export const LOADING_DELAY_MS = 300;

function useDelayed(delayMs: number): boolean {
  const [visible, setVisible] = useState(delayMs <= 0);
  useEffect(() => {
    if (delayMs <= 0) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [delayMs]);
  return visible;
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span className={styles.spinner} role="status">
      <span className="visually-hidden">{label}</span>
    </span>
  );
}

export function LoadingState({
  label = "Loading",
  delayMs = LOADING_DELAY_MS,
}: {
  label?: string;
  delayMs?: number;
}) {
  const visible = useDelayed(delayMs);
  return (
    <div className={styles.state} aria-busy="true">
      {visible && (
        <>
          <Spinner label={`${label}…`} />
          <p className={styles.description} aria-hidden="true">
            {label}…
          </p>
        </>
      )}
    </div>
  );
}

export function Skeleton({ height = "1rem", width = "100%" }: { height?: string; width?: string }) {
  return <div className={styles.skeleton} style={{ height, width }} aria-hidden="true" />;
}

export function SkeletonGrid({
  items = 8,
  label = "Loading…",
  delayMs = LOADING_DELAY_MS,
}: {
  items?: number;
  label?: string;
  delayMs?: number;
}) {
  const visible = useDelayed(delayMs);
  return (
    <div className={styles.skeletonGrid} aria-busy="true">
      {visible && (
        <>
          <span role="status" className="visually-hidden">
            {label}
          </span>
          {Array.from({ length: items }, (_, index) => (
            <div key={index} className={styles.skeletonCard}>
              <div className={styles.skeletonSquare} aria-hidden="true" />
              <Skeleton width="80%" />
              <Skeleton width="55%" height="0.8rem" />
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export function SkeletonList({
  rows = 5,
  label = "Loading…",
  delayMs = LOADING_DELAY_MS,
}: {
  rows?: number;
  label?: string;
  delayMs?: number;
}) {
  const visible = useDelayed(delayMs);
  return (
    <div className={styles.skeletonList} aria-busy="true">
      {visible && (
        <>
          <span role="status" className="visually-hidden">
            {label}
          </span>
          {Array.from({ length: rows }, (_, index) => (
            <Skeleton key={index} height="3.5rem" />
          ))}
        </>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={`${styles.state} ${styles.panel}`}>
      <p className={styles.title}>{title}</p>
      {description !== undefined && <p className={styles.description}>{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
  heading = false,
}: {
  title?: string;
  description?: ReactNode;
  onRetry?: (() => void) | undefined;
  heading?: boolean;
}) {
  return (
    <div className={`${styles.state} ${styles.panel} ${styles.error}`} role="alert">
      {heading ? (
        <h1 className={styles.title} tabIndex={-1} data-page-heading>
          {title}
        </h1>
      ) : (
        <p className={styles.title}>{title}</p>
      )}
      {description !== undefined && <p className={styles.description}>{description}</p>}
      {onRetry !== undefined && (
        <Button variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function QueryErrorState({
  error,
  onRetry,
  heading = false,
}: {
  error: ApiError;
  onRetry?: () => void;
  heading?: boolean;
}) {
  const { title, description } = describeProblem(error);
  return (
    <ErrorState
      title={title}
      description={description}
      onRetry={isRetryable(error) ? onRetry : undefined}
      heading={heading}
    />
  );
}

export function DegradedNotice({ children }: { children: ReactNode }) {
  return (
    <p className={styles.notice} role="status">
      {children}
    </p>
  );
}
