import type { ApiError } from "@/api/problem";
import { describeProblem, fieldErrors, problemCode, problemKind } from "@/api/problem";

import type { ActionFailure } from "./ReasonDialog";

export function moderationFailure(error: ApiError, action: "hide" | "restore"): ActionFailure {
  const code = problemCode(error);
  if (code === "already_hidden") {
    return {
      message: "Another admin already hid this. The page now shows its current state.",
      settled: true,
    };
  }
  if (code === "not_hidden") {
    return {
      message: "This is no longer hidden. The page now shows its current state.",
      settled: true,
    };
  }
  switch (problemKind(error)) {
    case "not_found":
      return {
        message: "This content no longer exists or can't be moderated.",
        settled: true,
      };
    case "forbidden":
      return { message: "Your account can't moderate content any more.", settled: true };
    case "unauthorized":
      return { message: "Your session ended. Sign in again to continue.", settled: true };
    case "validation": {
      const reason = fieldErrors(error).reason;
      if (reason !== undefined) {
        return { message: reason, field: "reason", settled: false };
      }
      break;
    }
    default:
      break;
  }
  const verb = action === "hide" ? "hide" : "restore";
  return {
    message: `Couldn't ${verb} it: ${describeProblem(error).title}.`,
    settled: false,
  };
}
