/** Threads in the hand-made order; threads the order does not know yet come first, as they were. */
export function sortByManualOrder<T>(
  items: readonly T[],
  order: readonly string[] | undefined,
  getKey: (item: T) => string,
): readonly T[] {
  if (order === undefined || order.length === 0) return items;
  const rank = new Map(order.map((key, index) => [key, index] as const));
  const fresh = items.filter((item) => !rank.has(getKey(item)));
  const known = items
    .filter((item) => rank.has(getKey(item)))
    .toSorted((left, right) => rank.get(getKey(left))! - rank.get(getKey(right))!);
  return [...fresh, ...known];
}

/** The list order after `movedKey` is dropped before or after `targetKey`; null when nothing moves. */
export function moveInOrder(
  visibleKeys: readonly string[],
  movedKey: string,
  targetKey: string,
  placeAfter: boolean,
): readonly string[] | null {
  if (movedKey === targetKey) return null;
  const without = visibleKeys.filter((key) => key !== movedKey);
  const targetIndex = without.indexOf(targetKey);
  if (targetIndex === -1 || !visibleKeys.includes(movedKey)) return null;
  const next = without.toSpliced(targetIndex + (placeAfter ? 1 : 0), 0, movedKey);
  return next.every((key, index) => key === visibleKeys[index]) ? null : next;
}

/** The drag in progress, shared by rows because a drop target cannot read the dragged data. */
let draggedThread: { readonly scope: string; readonly key: string } | null = null;

export function startManualDrag(scope: string, key: string) {
  draggedThread = { scope, key };
}

export function endManualDrag() {
  draggedThread = null;
}

export function manualDragOver(scope: string, key: string): boolean {
  return draggedThread !== null && draggedThread.scope === scope && draggedThread.key !== key;
}

export function manualDraggedKey(): string | null {
  return draggedThread?.key ?? null;
}
