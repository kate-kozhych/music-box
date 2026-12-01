import { describeProblem, fieldErrors } from "@/api/problem";
import type { ApiError } from "@/api/problem";

export function diaryError(error: ApiError): string {
  const fields = fieldErrors(error);
  return (
    fields.listened_on ??
    fields.note ??
    fields.rating ??
    fields.visibility ??
    describeProblem(error).title
  );
}
