export const MAX_TRACKED_COMPANIES_PER_USER = 10;
export const TRACK_LIMIT_REACHED_ERROR = "TRACK_LIMIT_REACHED";
export const TRACK_ACTION_RATE_LIMIT_ERROR = "Too many track actions";

function extractErrorStrings(error: unknown): string[] {
  const strings: string[] = [];
  if (typeof error === "string") {
    strings.push(error);
  }
  if (error instanceof Error) {
    strings.push(error.message);
  }
  if (error && typeof error === "object") {
    const maybeMessage = Reflect.get(error, "message");
    if (typeof maybeMessage === "string") {
      strings.push(maybeMessage);
    }
    const maybeData = Reflect.get(error, "data");
    if (typeof maybeData === "string") {
      strings.push(maybeData);
    } else if (maybeData && typeof maybeData === "object") {
      const dataMessage = Reflect.get(maybeData, "message");
      if (typeof dataMessage === "string") {
        strings.push(dataMessage);
      }
      try {
        strings.push(JSON.stringify(maybeData));
      } catch {
        // Ignore circular data payloads.
      }
    }
    try {
      strings.push(JSON.stringify(error));
    } catch {
      // Ignore circular objects.
    }
  }
  return strings;
}

export function isTrackLimitReachedError(error: unknown): boolean {
  return extractErrorStrings(error).some((value) =>
    value.includes(TRACK_LIMIT_REACHED_ERROR),
  );
}

export function isTrackActionRateLimitError(error: unknown): boolean {
  return extractErrorStrings(error).some((value) =>
    value.includes(TRACK_ACTION_RATE_LIMIT_ERROR),
  );
}
