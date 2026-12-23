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

/** Draws the drop line on a row of a hand-ordered list. */
export const MANUAL_DROP_CLASS_NAME =
  "relative data-[manual-drop=before]:before:absolute data-[manual-drop=before]:before:inset-x-0 data-[manual-drop=before]:before:top-0 data-[manual-drop=before]:before:z-20 data-[manual-drop=before]:before:h-0.5 data-[manual-drop=before]:before:bg-primary data-[manual-drop=after]:after:absolute data-[manual-drop=after]:after:inset-x-0 data-[manual-drop=after]:after:bottom-0 data-[manual-drop=after]:after:z-20 data-[manual-drop=after]:after:h-0.5 data-[manual-drop=after]:after:bg-primary";

export interface ManualDrop {
  readonly scope: string;
  readonly movedKey: string;
  readonly targetKey: string;
  readonly target: HTMLElement;
  readonly placeAfter: boolean;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

const rowOfKey = (key: string) =>
  document.querySelector<HTMLElement>(`[data-manual-key="${CSS.escape(key)}"]`);

/** Where releasing the pointer would put the dragged row within its own list, if anywhere. */
export function resolveManualDrop(movedKey: string, point: Point): ManualDrop | null {
  const scope = rowOfKey(movedKey)?.dataset.manualScope;
  const target = document
    .elementFromPoint(point.x, point.y)
    ?.closest<HTMLElement>("[data-manual-key]");
  const targetKey = target?.dataset.manualKey;
  if (!scope || !target || !targetKey || targetKey === movedKey) return null;
  if (target.dataset.manualScope !== scope) return null;
  const rect = target.getBoundingClientRect();
  return { scope, movedKey, targetKey, target, placeAfter: point.y > rect.top + rect.height / 2 };
}

/** The keys of one hand-ordered list, as the rows show it. */
export function manualScopeKeys(scope: string): readonly string[] {
  return [
    ...document.querySelectorAll<HTMLElement>(`[data-manual-scope="${CSS.escape(scope)}"]`),
  ].flatMap((row) => row.dataset.manualKey ?? []);
}

let preview: {
  readonly node: HTMLElement;
  readonly source: HTMLElement;
  readonly offset: Point;
} | null = null;
let marked: HTMLElement | null = null;

/** Carries a copy of the whole row under the pointer and marks where it would land. */
export function showManualDrag(movedKey: string, point: Point, drop: ManualDrop | null) {
  const source = rowOfKey(movedKey);
  if (!source) return false;
  if (preview === null) {
    const rect = source.getBoundingClientRect();
    const node = source.cloneNode(true) as HTMLElement;
    node.removeAttribute("data-manual-key");
    node.removeAttribute("data-manual-scope");
    Object.assign(node.style, {
      position: "fixed",
      margin: "0",
      width: `${rect.width}px`,
      pointerEvents: "none",
      zIndex: "9999",
      listStyle: "none",
    });
    node.classList.add("rounded-md", "bg-sidebar", "shadow-lg");
    document.body.append(node);
    source.style.opacity = "0.4";
    preview = {
      node,
      source,
      offset: { x: point.x - rect.left, y: Math.min(point.y - rect.top, rect.height) },
    };
  }
  preview.node.style.left = `${point.x - preview.offset.x}px`;
  preview.node.style.top = `${point.y - preview.offset.y}px`;
  if (marked !== drop?.target) marked?.removeAttribute("data-manual-drop");
  marked = drop?.target ?? null;
  marked?.setAttribute("data-manual-drop", drop?.placeAfter ? "after" : "before");
  return true;
}

export function clearManualDrag() {
  preview?.node.remove();
  preview?.source.style.removeProperty("opacity");
  preview = null;
  marked?.removeAttribute("data-manual-drop");
  marked = null;
}
