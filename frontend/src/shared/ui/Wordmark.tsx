import styles from "./wordmark.module.css";

export type WordmarkSize = "sm" | "md" | "lg";

export function Wordmark({ size = "md" }: { size?: WordmarkSize }) {
  return (
    <span className={`${styles.wordmark} ${styles[size]}`}>
      <span className="visually-hidden">musicbox</span>
      <span aria-hidden="true">
        music<span className={styles.box}>box</span>
      </span>
    </span>
  );
}
