import { Link } from "react-router";

import styles from "./tabLinks.module.css";

export type TabLink = {
  id: string;
  label: string;
  to: string;
};

export function TabLinks({
  tabs,
  active,
  label,
}: {
  tabs: readonly TabLink[];
  active: string;
  label: string;
}) {
  return (
    <nav className={styles.tabs} aria-label={label}>
      <ul className={styles.list}>
        {tabs.map((tab) => (
          <li key={tab.id}>
            <Link
              to={tab.to}
              className={tab.id === active ? `${styles.tab} ${styles.active}` : styles.tab}
              aria-current={tab.id === active ? "page" : undefined}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
