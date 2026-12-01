/**
 * The profile grid shows the newest post first, three per row.
 * Returns up to three rows of the grid around `selectedId`, so the selected post
 * is seen next to its real neighbors.
 */
export function feedWindow<T extends { id: string; scheduledAt: Date }>(
  posts: T[],
  selectedId: string,
  rows = 3,
): T[] {
  const ordered = [...posts].sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());
  const index = ordered.findIndex((p) => p.id === selectedId);
  if (index === -1) return [];

  const selectedRow = Math.floor(index / 3);
  const totalRows = Math.ceil(ordered.length / 3);
  // Center the selected row when possible, without running past either end.
  const firstRow = Math.max(0, Math.min(selectedRow - Math.floor(rows / 2), totalRows - rows));
  return ordered.slice(firstRow * 3, (firstRow + rows) * 3);
}
