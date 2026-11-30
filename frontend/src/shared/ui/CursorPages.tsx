import { Fragment, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "./Button";
import styles from "./cursorPages.module.css";

export type CursorPageProps = {
  cursor: string | undefined;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  more: (nextCursor: string | null) => ReactNode;
};

export function CursorPages({
  renderPage,
  moreLabel = "Show more",
}: {
  renderPage: (page: CursorPageProps) => ReactNode;
  moreLabel?: string;
}) {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  return (
    <>
      {cursors.map((cursor, index) => (
        <Fragment key={cursor ?? "first"}>
          {renderPage({
            cursor,
            index,
            isFirst: index === 0,
            isLast: index === cursors.length - 1,
            more: (nextCursor) =>
              index === cursors.length - 1 && nextCursor !== null ? (
                <div className={styles.more}>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setCursors((current) => [...current, nextCursor]);
                    }}
                  >
                    {moreLabel}
                  </Button>
                </div>
              ) : null,
          })}
        </Fragment>
      ))}
    </>
  );
}
