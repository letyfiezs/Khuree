export function isDesktopPlayback(userAgent: string | null) {
  return !/Android|iPhone|iPad|iPod|Mobile/i.test(userAgent ?? "");
}

export function canPlayOnDevice(kind: string, userAgent: string | null) {
  return !isDesktopPlayback(userAgent) || kind === "series";
}
