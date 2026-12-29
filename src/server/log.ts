type Fields = Record<string, string | number | boolean | undefined>;

/**
 * One JSON object per line, the format Cloud Logging reads.
 * Never pass applicant details (names, emails, answers).
 */
export function log(
  severity: "INFO" | "WARNING" | "ERROR",
  message: string,
  fields: Fields = {},
) {
  console.log(JSON.stringify({ ...fields, severity, message }));
}

/** The error's type and code only: its message may quote applicant data. */
export function errorFields(error: unknown): Fields {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : undefined;
  return {
    errorName: error instanceof Error ? error.name : typeof error,
    errorCode: code,
  };
}
