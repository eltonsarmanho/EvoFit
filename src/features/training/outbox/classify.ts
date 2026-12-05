import { AppApiError } from "@/services/api/errors";

/** What the engine does with an item whose send failed. */
export type Failure =
  | {
      action: "retry";
      /** Seconds the server asked to wait (429). */ retryAfter?: number;
    }
  | {
      action: "attention";
      /** HTTP status kept for local diagnosis. */ status: number;
    }
  | { action: "pause" };

/**
 * Decides the fate of a failed send (TRAIN-28, TRAIN-29, TRAIN-32). Anything not clearly
 * definitive is retried: a record is never discarded or flagged on a guess.
 */
export function classify(error: unknown): Failure {
  if (!(error instanceof AppApiError)) return { action: "retry" };
  if (error.kind === "session_expired") return { action: "pause" };
  if (error.kind !== "http" || error.status === undefined)
    return { action: "retry" };
  const { status } = error;
  if (status === 429)
    return error.retryAfter === undefined
      ? { action: "retry" }
      : { action: "retry", retryAfter: error.retryAfter };
  if (status >= 400 && status < 500 && status !== 401 && status !== 408)
    return { action: "attention", status };
  return { action: "retry" };
}
