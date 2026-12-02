import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { useAppDispatch, useAppSelector } from "@/app/store";
import { initialiseSession } from "@/features/auth/session";
import { useOnlineStatus } from "@/shared/hooks/useOnlineStatus";
import { Button, ButtonLink } from "@/shared/ui/Button";
import { Icon } from "@/shared/ui/Icon";
import { Wordmark } from "@/shared/ui/Wordmark";

import { MarkReadFailureBanner } from "@/features/notifications/MarkReadFailureBanner";
import { unreadLabel } from "@/features/notifications/notificationText";
import { UnreadBadge } from "@/features/notifications/UnreadBadge";
import { useUnreadCount } from "@/features/notifications/useUnreadCount";

import { AccountMenu } from "./AccountMenu";
import styles from "./layout.module.css";
import { bottomItems, primaryItems } from "./navigation";

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.navLink} ${styles.active}` : (styles.navLink ?? "");
}

function bottomClass({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.bottomLink} ${styles.active}` : (styles.bottomLink ?? "");
}

function useFocusOnNavigation() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) {
      return;
    }
    previous.current = pathname;
    const heading = mainRef.current?.querySelector<HTMLElement>("[data-page-heading]");
    (heading ?? mainRef.current)?.focus();
  }, [pathname]);
  return mainRef;
}

function StatusBanners() {
  const dispatch = useAppDispatch();
  const online = useOnlineStatus();
  const status = useAppSelector((state) => state.auth.status);
  return (
    <div className={styles.banners}>
      {!online && (
        <p className={styles.banner} role="status">
          You&apos;re offline. Browsing may be out of date and changes are paused.
        </p>
      )}
      {status === "unavailable" && (
        <div className={styles.banner} role="status">
          <span>We couldn&apos;t restore your session. You&apos;re browsing as a guest.</span>
          <Button
            variant="ghost"
            onClick={() => {
              void initialiseSession(dispatch);
            }}
          >
            Retry
          </Button>
        </div>
      )}
      <MarkReadFailureBanner className={styles.banner} />
    </div>
  );
}

export function AppLayout() {
  const user = useAppSelector((state) => state.auth.user);
  const unread = useUnreadCount();
  const mainRef = useFocusOnNavigation();

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#main">
        Skip to main content
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand}>
            <Wordmark size="sm" />
          </Link>
          <nav className={styles.nav} aria-label="Main">
            <ul className={styles.navList}>
              {primaryItems(user).map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end ?? false} className={navClass}>
                    {item.label}
                    {item.to === "/notifications" && (
                      <UnreadBadge count={unread} className={styles.navBadge} />
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className={styles.session}>
            {user === null ? (
              <>
                <ButtonLink to="/login" variant="ghost" className={styles.desktopOnly}>
                  Log in
                </ButtonLink>
                <ButtonLink to="/register" variant="primary">
                  Sign up
                </ButtonLink>
              </>
            ) : (
              <AccountMenu user={user} />
            )}
          </div>
        </div>
      </header>
      <StatusBanners />

      <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <p>
          Music metadata from{" "}
          <a href="https://musicbrainz.org" rel="noopener noreferrer" target="_blank">
            MusicBrainz
          </a>
          . Cover art from the{" "}
          <a href="https://coverartarchive.org" rel="noopener noreferrer" target="_blank">
            Cover Art Archive
          </a>
          .
        </p>
      </footer>

      <nav className={styles.bottomNav} aria-label="Quick">
        <ul className={styles.bottomList}>
          {bottomItems(user).map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end ?? false} className={bottomClass}>
                <span className={styles.iconWrap}>
                  <Icon name={item.icon} />
                  {item.to === "/notifications" && (
                    <UnreadBadge count={unread} className={styles.iconBadge} label={false} />
                  )}
                </span>
                <span>{item.label}</span>
                {item.to === "/notifications" && unread !== null && unread > 0 && (
                  <span className="visually-hidden">, {unreadLabel(unread)}</span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
