/** One line about why a command failed. A text that could hold a connection string stays hidden. */
export function failureText(error: unknown): string {
  if (!(error instanceof Error)) return "Unknown error";
  if (error.cause instanceof Error) return failureText(error.cause);
  const code = "code" in error && error.code ? `${error.code} ` : "";
  return code + (error.message.includes("://") ? error.name : error.message);
}
