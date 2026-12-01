import { useId } from "react";

import { RATING_STEPS, formatRating } from "@/shared/rating";

import styles from "./starRating.module.css";

export type StarRatingProps = {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  clearLabel?: string;
  disabled?: boolean;
  describedBy?: string;
};

function Star({ fill }: { fill: "full" | "half" | "empty" }) {
  return (
    <span className={`${styles.star} ${styles[fill] ?? ""}`} aria-hidden="true">
      ★
    </span>
  );
}

export function StarRating({
  label,
  value,
  onChange,
  clearLabel,
  disabled = false,
  describedBy,
}: StarRatingProps) {
  const name = useId();
  const labelId = `${name}-label`;
  const current = value === null ? "no rating" : `${formatRating(value)} out of 5`;
  return (
    <fieldset
      className={styles.group}
      disabled={disabled}
      aria-labelledby={labelId}
      aria-describedby={describedBy}
    >
      <legend id={labelId} className={styles.legend}>
        {label}: <span className={styles.value}>{current}</span>
      </legend>
      <div className={styles.stars}>
        {clearLabel !== undefined && (
          <label className={`${styles.option} ${styles.clear}`}>
            <input
              type="radio"
              name={name}
              className="visually-hidden"
              checked={value === null}
              onChange={() => {
                onChange(null);
              }}
            />
            <span className={styles.clearText}>{clearLabel}</span>
          </label>
        )}
        <span className={styles.track}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              fill={
                value !== null && value >= star
                  ? "full"
                  : value !== null && value >= star - 0.5
                    ? "half"
                    : "empty"
              }
            />
          ))}
          <span className={styles.hits}>
            {RATING_STEPS.map((step) => (
              <label key={step} className={styles.hit}>
                <input
                  type="radio"
                  name={name}
                  value={step}
                  className="visually-hidden"
                  checked={value === step}
                  onChange={() => {
                    onChange(step);
                  }}
                />
                <span className="visually-hidden">
                  {formatRating(step)} {step === 1 ? "star" : "stars"}
                </span>
              </label>
            ))}
          </span>
        </span>
      </div>
    </fieldset>
  );
}
