import { useParams } from "react-router";

import { NotFoundPage } from "./NotFoundPage";
import { PendingPage } from "./PendingPage";

const PROFILE_TABS = ["reviews", "diary", "ratings", "posts", "followers", "following"];

export function ProfilePendingPage() {
  const { username = "", tab } = useParams();
  if (tab !== undefined && !PROFILE_TABS.includes(tab)) {
    return <NotFoundPage />;
  }
  const section = tab === undefined ? "Profile" : `${tab[0]?.toUpperCase() ?? ""}${tab.slice(1)}`;
  return (
    <PendingPage
      title={`@${username} · ${section}`}
      description="Public profile, reviews, diary, ratings and connections."
    />
  );
}
