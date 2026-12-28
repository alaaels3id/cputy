export { defaultItems, itemsInside, totalSize } from '../../electron/scanners/defaultItems';

/** A copy of the set with the ids added or removed. */
export function withIds(set: ReadonlySet<string>, ids: string[], present: boolean): Set<string> {
  const next = new Set(set);
  ids.forEach((id) => (present ? next.add(id) : next.delete(id)));
  return next;
}
