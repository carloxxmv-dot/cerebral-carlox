export const NOW_FRACTION = 1 / 3;

export function weekScrollTop({
  targetTop,
  headerHeight,
  viewportHeight,
  contentHeight,
  fraction = 0,
}: {
  targetTop: number;
  headerHeight: number;
  viewportHeight: number;
  contentHeight: number;
  fraction?: number;
}): number {
  const visible = Math.max(0, viewportHeight - headerHeight);
  const max = Math.max(0, contentHeight - viewportHeight);
  return Math.round(
    Math.min(max, Math.max(0, targetTop - headerHeight - visible * fraction)),
  );
}

export const WEEK_MIN_HEIGHT = 320;
export const WEEK_BOTTOM_GAP = 24;

export function weekMaxHeight({
  top,
  windowHeight,
  min = WEEK_MIN_HEIGHT,
  gap = WEEK_BOTTOM_GAP,
}: {
  top: number;
  windowHeight: number;
  min?: number;
  gap?: number;
}): number {
  return Math.round(Math.max(min, windowHeight - Math.max(0, top) - gap));
}

export function clockLabel(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function coveredHourLabels(
  minutes: number,
  rowHeight: number,
  { badge = 16, labelTop = 6, labelHeight = 16 } = {},
): number[] {
  const hour = Math.floor(minutes / 60) % 24;
  const y = ((minutes % 60) / 60) * rowHeight;
  const covered: number[] = [];
  if (y - badge / 2 < labelTop + labelHeight) covered.push(hour);
  if (hour < 23 && y + badge / 2 > rowHeight + labelTop) covered.push(hour + 1);
  return covered;
}
