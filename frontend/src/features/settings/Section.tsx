import type { ReactNode } from "react";

import styles from "./settings.module.css";

export function Section({
  id,
  title,
  description,
  tone = "default",
  children,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  tone?: "default" | "danger";
  children: ReactNode;
}) {
  return (
    <section
      className={tone === "danger" ? `${styles.section} ${styles.danger}` : styles.section}
      aria-labelledby={`${id}-title`}
    >
      <div className={styles.sectionIntro}>
        <h2 id={`${id}-title`} className={styles.sectionTitle}>
          {title}
        </h2>
        {description !== undefined && <p className={styles.sectionText}>{description}</p>}
      </div>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

export function FormStatus({ tone, children }: { tone: "success" | "error"; children: ReactNode }) {
  return (
    <p
      className={tone === "success" ? styles.success : styles.failure}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}
