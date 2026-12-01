import { Link, useNavigate, useParams } from "react-router";

import { usePostsPartialUpdateMutation, usePostsRetrieveQuery } from "@/api/generated/coreApi";
import { problemKind } from "@/api/problem";
import { NotFoundPage } from "@/app/pages/NotFoundPage";
import { useAppSelector } from "@/app/store";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { postPath } from "@/shared/paths";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState, QueryErrorState } from "@/shared/ui/States";

import { composerFailure } from "./postErrors";
import { PostComposer } from "./PostComposer";

export function EditPostPage() {
  const { postId = "" } = useParams();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const { data, error, isLoading, refetch } = usePostsRetrieveQuery({
    postId: encodeURIComponent(postId),
  });
  const [save] = usePostsPartialUpdateMutation();
  useDocumentTitle("Edit post");

  if (isLoading) {
    return <LoadingState label="Loading post" />;
  }
  if (problemKind(error) === "not_found") {
    return <NotFoundPage />;
  }
  if (error !== undefined || data === undefined) {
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
  const header = (
    <PageHeader
      title="Edit post"
      description={<Link to={postPath(data.id)}>Back to the post</Link>}
    />
  );
  if (user?.id !== data.author.user_id) {
    return (
      <>
        {header}
        <ErrorState
          title="You don't have permission"
          description="Only the author can edit a post."
        />
      </>
    );
  }
  if (data.hidden) {
    return (
      <>
        {header}
        <EmptyState
          title="This post is hidden"
          description="A moderator hid it, so it can't be edited. You can still delete it."
        />
      </>
    );
  }
  return (
    <>
      {header}
      <PostComposer
        label="Post"
        submitLabel="Save changes"
        initial={{ body: data.body, album: data.album }}
        onCancel={() => {
          void navigate(postPath(data.id));
        }}
        onSubmit={async ({ body, album }) => {
          const result = await save({
            postId: encodeURIComponent(data.id),
            patchedPostEditRequest: { body, album_id: album?.id ?? null },
          });
          if (result.error === undefined) {
            await navigate(postPath(data.id), { replace: true });
            return { ok: true };
          }
          if (problemKind(result.error) === "not_found") {
            return {
              ok: false,
              form: "This post was removed. Copy your text if you want to keep it.",
            };
          }
          return composerFailure(result.error);
        }}
      />
    </>
  );
}
