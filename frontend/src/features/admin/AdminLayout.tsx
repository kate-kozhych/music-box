import { NavLink, Outlet } from "react-router";

import { useAppSelector } from "@/app/store";
import { PageHeader } from "@/shared/ui/PageHeader";

import styles from "./admin.module.css";

const SECTIONS = [
  { to: "/admin/users", label: "Users" },
  { to: "/admin/content-log", label: "Content log" },
  { to: "/admin/account-log", label: "Account log" },
];

function tabClass({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.tab} ${styles.active}` : (styles.tab ?? "");
}

export function AdminLayout() {
  const userId = useAppSelector((state) => state.auth.user?.id);
  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Administration"
        title="Moderation"
        description="Manage accounts and review moderation history. Every action is checked again by the server."
      />
      <nav aria-label="Administration" className={styles.tabs}>
        <ul className={styles.tabList}>
          {SECTIONS.map((section) => (
            <li key={section.to}>
              <NavLink to={section.to} className={tabClass}>
                {section.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <Outlet key={userId} />
    </div>
  );
}
