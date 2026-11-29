import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { ButtonLink } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";

export function NotFoundPage() {
  useDocumentTitle("Page not found");
  return (
    <>
      <PageHeader
        eyebrow="404"
        title="Page not found"
        description="This page doesn't exist, or the link is wrong."
      />
      <ButtonLink to="/" variant="primary">
        Go to Discover
      </ButtonLink>
    </>
  );
}
