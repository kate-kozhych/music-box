import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import type { LinkProps } from "react-router";

import styles from "./button.module.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type CommonProps = { variant?: ButtonVariant; block?: boolean; children: ReactNode };

function classes(variant: ButtonVariant, block: boolean, extra?: string): string {
  return [styles.button, styles[variant], block ? styles.block : "", extra ?? ""]
    .filter(Boolean)
    .join(" ");
}

export function Button({
  variant = "primary",
  block = false,
  type = "button",
  className,
  busy = false,
  disabled,
  children,
  ...rest
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button
      {...rest}
      type={type}
      className={classes(variant, block, className)}
      disabled={disabled === true || busy}
      aria-busy={busy || undefined}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "secondary",
  block = false,
  className,
  children,
  ...rest
}: CommonProps & LinkProps) {
  return (
    <Link {...rest} className={classes(variant, block, className)}>
      {children}
    </Link>
  );
}
