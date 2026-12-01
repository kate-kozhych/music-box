import { describeProblem, fieldErrors, problemCode } from "@/api/problem";
import type { ApiError } from "@/api/problem";

import type { ComposerResult } from "./PostComposer";

export function composerFailure(error: ApiError): ComposerResult {
  const code = problemCode(error);
  if (code === "unknown_album") {
    return { ok: false, album: "That album isn't available any more. Remove it or pick another." };
  }
  if (code === "content_hidden") {
    return { ok: false, form: "A moderator hid this post, so it can't be edited." };
  }
  const fields = fieldErrors(error);
  if (fields.body !== undefined || fields.album_id !== undefined) {
    return {
      ok: false,
      ...(fields.body === undefined ? {} : { body: fields.body }),
      ...(fields.album_id === undefined ? {} : { album: fields.album_id }),
    };
  }
  return { ok: false, form: `${describeProblem(error).title}. Your text is still here.` };
}
