export const PAGE_SIZE = 24;

export function parsePage(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number.parseInt(raw || "1", 10);
  if (!Number.isFinite(page) || page < 1) return 1;
  return page;
}

export function paginateItems<T>(items: T[], page: number, pageSize = PAGE_SIZE) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: current,
    totalPages,
    total,
    pageSize,
  };
}

export function pageHref(basePath: string, page: number) {
  const path = basePath || "/";
  if (page <= 1) return path;
  const join = path.includes("?") ? "&" : "?";
  return `${path}${join}page=${page}`;
}

/** Compact page list: 1 … 4 5 6 … 20 */
export function visiblePages(current: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages = new Set<number>([1, totalPages, current, current - 1, current + 1, current - 2, current + 2]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
  const result: (number | "ellipsis")[] = [];
  for (const page of sorted) {
    const prev = result[result.length - 1];
    if (typeof prev === "number" && page - prev > 1) result.push("ellipsis");
    result.push(page);
  }
  return result;
}
