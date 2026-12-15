const allowed = /^\/(?:dashboard|analytics|notifications|admin|courses|roadmap|blog|news|verify)(?:\/|$)/;

export function safeReturnTo(value: unknown): string {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/") ||
      value.startsWith("//") || value.includes("\\") || /%2f|%5c/i.test(value.split(/[?#]/)[0])) return "/dashboard";
  const url = URL.parse(value, "https://academy.invalid");
  if (!url || url.origin !== "https://academy.invalid" || !allowed.test(url.pathname)) return "/dashboard";
  return url.pathname + url.search + url.hash;
}

export function loginLink(path: string) {
  return "/login?" + new URLSearchParams({ next: safeReturnTo(path) });
}
