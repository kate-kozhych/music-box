import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import { useAppDispatch } from "@/app/store";
import type { SessionUser } from "@/features/auth/authSlice";
import { logout } from "@/features/auth/session";
import { Avatar } from "@/shared/ui/Avatar";
import { Icon } from "@/shared/ui/Icon";

import styles from "./layout.module.css";
import { accountItems } from "./navigation";

export function AccountMenu({ user }: { user: SessionUser }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
  };

  return (
    <div
      className={styles.account}
      ref={rootRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.accountButton}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        <Avatar
          name={user.display_name}
          seed={user.id}
          url={user.avatar_url}
          size="xs"
          decorative
        />
        <span className={styles.accountName}>{user.display_name}</span>
        <span className="visually-hidden">account menu</span>
        <Icon name="chevron" size={16} />
      </button>
      <div id={menuId} className={styles.accountPanel} hidden={!open}>
        <p className={styles.accountMeta}>@{user.username}</p>
        <ul className={styles.accountList}>
          {accountItems(user).map((item) => (
            <li key={item.to}>
              <Link to={item.to} className={styles.accountLink} onClick={close}>
                {item.label}
              </Link>
            </li>
          ))}
          <li>
            <button
              type="button"
              className={styles.accountLink}
              onClick={() => {
                close();
                void Promise.resolve(navigate("/", { flushSync: true })).then(() =>
                  logout(dispatch),
                );
              }}
            >
              Log out
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
