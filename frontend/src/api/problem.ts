import type { SerializedError } from "@reduxjs/toolkit";
import type { FetchBaseQueryError } from "@reduxjs/toolkit/query";

export type ProblemKind =
  | "network"
  | "server"
  | "catalog_unavailable"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "validation"
  | "conflict"
  | "unknown";

export type FieldError = { field: string; code: string; message: string };

export type ProblemBody = {
  status?: number;
  code?: string;
  title?: string;
  detail?: string;
  errors?: FieldError[];
  retry_after_seconds?: number;
};

export type ApiError = FetchBaseQueryError | SerializedError | undefined;

const MESSAGES: Record<ProblemKind, { title: string; description: string }> = {
  network: {
    title: "Can't reach musicbox",
    description: "Check your connection and try again.",
  },
  server: {
    title: "Something went wrong on our side",
    description: "Please try again in a moment.",
  },
  catalog_unavailable: {
    title: "Music catalog temporarily unavailable",
    description: "Try again in a moment.",
  },
  unauthorized: {
    title: "Please sign in",
    description: "Your session has ended. Sign in to continue.",
  },
  forbidden: {
    title: "You don't have permission",
    description: "Your account can't open this page.",
  },
  not_found: {
    title: "Not found",
    description: "It may have been removed, or the link is wrong.",
  },
  rate_limited: {
    title: "Too many attempts",
    description: "Wait a little before trying again.",
  },
  validation: {
    title: "Check the highlighted fields",
    description: "Some values weren't accepted.",
  },
  conflict: {
    title: "That conflicts with existing data",
    description: "Change the values and try again.",
  },
  unknown: {
    title: "Something went wrong",
    description: "Please try again.",
  },
};

function isFetchError(error: ApiError): error is FetchBaseQueryError {
  return error !== undefined && "status" in error;
}

export function problemBody(error: ApiError): ProblemBody | null {
  if (!isFetchError(error) || typeof error.status !== "number") {
    return null;
  }
  const data = error.data;
  return typeof data === "object" && data !== null ? (data as ProblemBody) : null;
}

export function problemKind(error: ApiError): ProblemKind {
  if (!isFetchError(error)) {
    return "unknown";
  }
  const { status } = error;
  if (status === "FETCH_ERROR" || status === "TIMEOUT_ERROR") {
    return "network";
  }
  if (status === "PARSING_ERROR") {
    return "server";
  }
  if (typeof status !== "number") {
    return "unknown";
  }
  if (problemBody(error)?.code === "catalog_unavailable") {
    return "catalog_unavailable";
  }
  if (status >= 500) {
    return "server";
  }
  const byStatus: Record<number, ProblemKind> = {
    401: "unauthorized",
    403: "forbidden",
    404: "not_found",
    409: "conflict",
    422: "validation",
    429: "rate_limited",
  };
  return byStatus[status] ?? "unknown";
}

export function problemCode(error: ApiError): string | undefined {
  return problemBody(error)?.code;
}

export function describeProblem(error: ApiError): { title: string; description: string } {
  return MESSAGES[problemKind(error)];
}

export function isRetryable(error: ApiError): boolean {
  const kind = problemKind(error);
  return kind === "network" || kind === "server" || kind === "catalog_unavailable";
}

export function fieldErrors(error: ApiError): Record<string, string> {
  const errors = problemBody(error)?.errors ?? [];
  return Object.fromEntries(errors.map((item) => [item.field, item.message]));
}

export function retryAfterSeconds(error: ApiError): number | null {
  const value = problemBody(error)?.retry_after_seconds;
  return typeof value === "number" && value > 0 ? value : null;
}
