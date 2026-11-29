import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { ErrorState } from "@/shared/ui/States";

export function RouteErrorPage() {
  useDocumentTitle("Something went wrong");
  return (
    <main id="main" style={{ padding: "4rem 1rem", maxWidth: "40rem", margin: "0 auto" }}>
      <h1 className="visually-hidden">Something went wrong</h1>
      <ErrorState
        title="Something went wrong"
        description="This page couldn't be shown. Reload to try again."
        onRetry={() => {
          window.location.reload();
        }}
      />
    </main>
  );
}
