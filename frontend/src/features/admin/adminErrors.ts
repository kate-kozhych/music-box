import type { ApiError } from "@/api/problem";
import { describeProblem, fieldErrors, problemCode, problemKind } from "@/api/problem";
import type { ActionFailure } from "@/features/moderation/ReasonDialog";

export function accountActionFailure(error: ApiError, action: "block" | "unblock"): ActionFailure {
  switch (problemCode(error)) {
    case "cannot_block_self":
      return { message: "You can't block your own account.", settled: true };
    case "last_admin":
      return {
        message: "This is the last active administrator, so the account can't be blocked.",
        settled: true,
      };
    default:
      break;
  }
  switch (problemKind(error)) {
    case "not_found":
      return {
        message: "This account no longer exists. The list now shows current accounts.",
        settled: true,
      };
    case "forbidden":
      return { message: "Your account can't manage users any more.", settled: true };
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
  return {
    message: `Couldn't ${action} the account: ${describeProblem(error).title}.`,
    settled: false,
  };
}
