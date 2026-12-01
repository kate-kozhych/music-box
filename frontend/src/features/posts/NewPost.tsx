import { useState } from "react";
import { Link } from "react-router";

import { usePostsCreateMutation } from "@/api/generated/coreApi";
import { postPath } from "@/shared/paths";

import { composerFailure } from "./postErrors";
import { PostComposer } from "./PostComposer";
import styles from "./posts.module.css";

export function NewPost() {
  const [create] = usePostsCreateMutation();
  const [posted, setPosted] = useState<string | null>(null);
  return (
    <section aria-label="New post" className={styles.picker}>
      <PostComposer
        submitLabel="Post"
        clearOnSuccess
        onSubmit={async ({ body, album }) => {
          setPosted(null);
          const result = await create({
            postCreateRequest: { body, album_id: album?.id ?? null },
          });
          if (result.error === undefined) {
            setPosted(result.data.id);
            return { ok: true };
          }
          return composerFailure(result.error);
        }}
      />
      {posted !== null && (
        <p className={styles.success} role="status">
          Posted. <Link to={postPath(posted)}>View post</Link>
        </p>
      )}
    </section>
  );
}
