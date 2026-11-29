import type { ReactNode } from "react";

import { Wordmark } from "@/shared/ui/Wordmark";

import styles from "./authCard.module.css";

export function AuthCard({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className={styles.wrap}>
      <section className={styles.card} aria-labelledby="auth-title">
        <Wordmark size="md" />
        <h1 id="auth-title" className={styles.title} tabIndex={-1} data-page-heading>
          {title}
        </h1>
        {children}
        <p className={styles.footer}>{footer}</p>
      </section>
    </div>
  );
}

export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <p className={styles.alert} role="alert">
      {children}
    </p>
  );
}
