import { Navigate, useParams } from "react-router";

import { useAlbumsRetrieveByMbidQuery } from "@/api/generated/coreApi";
import { problemCode, problemKind, retryAfterSeconds } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { albumPath, isMbid } from "@/shared/paths";
import { ButtonLink } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState, QueryErrorState } from "@/shared/ui/States";

function InvalidMbid() {
  useDocumentTitle("Album not found");
  return (
    <>
      <PageHeader title="Album not found" />
      <EmptyState
        title="That isn't a valid MusicBrainz ID"
        description="Album links from search use the release group's MBID. Check the link or search again."
        action={<ButtonLink to="/search">Search albums</ButtonLink>}
      />
    </>
  );
}

function ImportAlbum({ mbid }: { mbid: string }) {
  useDocumentTitle("Opening album");
  const { data, error, refetch, isFetching } = useAlbumsRetrieveByMbidQuery({ mbid });

  if (data !== undefined) {
    return <Navigate to={albumPath(data)} replace />;
  }
  if (error === undefined) {
    return <LoadingState label="Opening album" />;
  }
  if (problemKind(error) === "not_found") {
    return <NotFoundPage />;
  }
  if (problemCode(error) === "unsupported_release_type") {
    return (
      <>
        <PageHeader title="Not an album or EP" />
        <EmptyState
          title="musicbox only lists albums and EPs"
          description="This MusicBrainz release group is a single, compilation or another type that isn't in the catalog."
          action={<ButtonLink to="/search">Search albums</ButtonLink>}
        />
      </>
    );
  }
  if (problemCode(error) === "catalog_unavailable") {
    const wait = retryAfterSeconds(error);
    return (
      <>
        <PageHeader title="Album" />
        <ErrorState
          title="Music catalog temporarily unavailable"
          description={
            wait === null
              ? "MusicBrainz isn't responding. Try again in a moment."
              : `MusicBrainz isn't responding. Try again in about ${wait} ${wait === 1 ? "second" : "seconds"}.`
          }
          onRetry={
            isFetching
              ? undefined
              : () => {
                  void refetch();
                }
          }
        />
      </>
    );
  }
  return (
    <QueryErrorState
      heading
      error={error}
      onRetry={() => {
        void refetch();
      }}
    />
  );
}

export function MbidAlbumPage() {
  const { mbid = "" } = useParams();
  return isMbid(mbid) ? <ImportAlbum mbid={mbid.toLowerCase()} /> : <InvalidMbid />;
}
