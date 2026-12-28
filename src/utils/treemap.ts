export interface Tile<T> {
  item: T;
  /** Position and size, in percent of the area. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Divides an area between items by their size: splits the list into two parts of similar size, cuts
 * the area between them along its longer side, and repeats inside each part.
 * @param items Largest first.
 * @param aspect How many times wider than tall the area is.
 */
export function treemap<T extends { size: number }>(items: T[], aspect: number): Tile<T>[] {
  const tiles: Tile<T>[] = [];
  const divide = (list: T[], x: number, y: number, width: number, height: number) => {
    if (list.length === 0) return;
    if (list.length === 1) {
      tiles.push({ item: list[0], x, y, width, height });
      return;
    }
    const total = list.reduce((sum, item) => sum + item.size, 0);
    let count = 1;
    let size = list[0].size;
    while (count < list.length - 1 && size < total * 0.42) size += list[count++].size;
    const share = size / total;
    if (width * aspect >= height) {
      divide(list.slice(0, count), x, y, width * share, height);
      divide(list.slice(count), x + width * share, y, width * (1 - share), height);
    } else {
      divide(list.slice(0, count), x, y, width, height * share);
      divide(list.slice(count), x, y + height * share, width, height * (1 - share));
    }
  };
  divide(items.filter((item) => item.size > 0), 0, 0, 100, 100);
  return tiles;
}
