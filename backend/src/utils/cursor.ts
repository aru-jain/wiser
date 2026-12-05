// A cursor is the _id of the last item the client already has.

// undefined = no cursor (first page), null = malformed cursor, string = valid
export function readCursor(raw: unknown): string | null | undefined {
  if (raw === undefined || raw === "") return undefined;
  // strict 24-hex check (isValidObjectId also accepts any 12-character string)
  return typeof raw === "string" && /^[0-9a-fA-F]{24}$/.test(raw) ? raw : null;
}

export function readLimit(raw: unknown, def = 10, max = 50): number {
  const n = parseInt(typeof raw === "string" ? raw : "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : def;
}

// Fetch limit + 1 rows. The extra row only tells us whether another page exists.
export function sliceCursorPage<T extends { _id: any }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return {
    data,
    hasMore,
    nextCursor: hasMore ? String(data[data.length - 1]._id) : null,
  };
}