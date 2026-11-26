import type { ContentItem } from "./content";
import { verticalDramaCategory } from "./vertical-drama";

export function isDesktopPlayback(userAgent: string | null) {
  return !/Android|iPhone|iPad|iPod|Mobile/i.test(userAgent ?? "");
}

export function canPlayOnDevice(item: Pick<ContentItem, "kind" | "genre">, userAgent: string | null) {
  return !isDesktopPlayback(userAgent) || item.kind !== "movie" || !item.genre.includes(verticalDramaCategory);
}
