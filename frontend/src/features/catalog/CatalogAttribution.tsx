import type { Attribution } from "@/api/generated/coreApi";

import styles from "./catalog.module.css";

export function CatalogAttribution({
  attribution,
  entityUrl,
  entityLabel = "this release group",
}: {
  attribution: Attribution;
  entityUrl?: string;
  entityLabel?: string;
}) {
  return (
    <aside className={styles.attribution} aria-label="Data sources">
      <p>
        Metadata:{" "}
        <a href={entityUrl ?? attribution.source.url} rel="noopener noreferrer" target="_blank">
          {attribution.source.name}
        </a>
        {entityUrl !== undefined && ` (${entityLabel})`}.{" "}
        {attribution.licences.map((licence, index) => (
          <span key={licence.url}>
            {index > 0 && "; "}
            <a href={licence.url} rel="noopener noreferrer license" target="_blank">
              {licence.name}
            </a>{" "}
            ({licence.applies_to})
          </span>
        ))}
        .
      </p>
      <p>
        <a href={attribution.cover_art.url} rel="noopener noreferrer" target="_blank">
          {attribution.cover_art.name}
        </a>
        : {attribution.cover_art.text}
      </p>
    </aside>
  );
}
