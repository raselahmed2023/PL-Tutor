export const PAGE_SIZE = 12;

export function pageNumber(value: unknown) {
  if (typeof value !== "string" || !/^[1-9]\d{0,4}$/.test(value)) return 1;
  return Number(value);
}

export function pageOf<T>(items: T[], page: number) {
  const start = (page - 1) * PAGE_SIZE;
  return { items: items.slice(start, start + PAGE_SIZE), hasMore: items.length > start + PAGE_SIZE };
}
