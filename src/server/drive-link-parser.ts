export function driveDocumentId(input: string) {
  const url = URL.parse(input);
  if (!url || url.protocol !== "https:" || !["drive.google.com", "docs.google.com"].includes(url.hostname)) return null;
  return url.pathname.match(/^\/(?:file|document|spreadsheets|presentation)\/d\/([\w-]+)(?:\/|$)/)?.[1] ?? null;
}
