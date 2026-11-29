import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { ButtonLink } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/States";
import { PageHeader } from "@/shared/ui/PageHeader";

export type PendingPageProps = {
  title: string;
  description: string;
};

export function PendingPage({ title, description }: PendingPageProps) {
  useDocumentTitle(title);
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState
        title="This screen isn't built yet"
        description="The route and its access rules are in place; the screen itself arrives in a later release. Nothing here is placeholder data."
        action={<ButtonLink to="/">Back to Discover</ButtonLink>}
      />
    </>
  );
}
