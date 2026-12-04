export function isSafeHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:";
  } catch (err) {
    void err;
    return false;
  }
}

export function resolveInstagramMediaKind(
  format: string,
  mediaCount: number,
): "image" | "reel" | "carousel" {
  if (format === "reel" || format === "video") {
    return "reel";
  }
  if (format === "carousel" || mediaCount > 1) {
    return "carousel";
  }
  return "image";
}

function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = formatter.formatToParts(new Date(utcMs));
  const lookup: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      lookup[part.type] = Number(part.value);
    }
  }
  const hour = lookup.hour === 24 ? 0 : lookup.hour;
  const asUtc = Date.UTC(
    lookup.year,
    lookup.month - 1,
    lookup.day,
    hour,
    lookup.minute,
    lookup.second,
  );
  return asUtc - utcMs;
}

export function localDateTimeToUtcIso(
  localDateTime: string,
  timeZone = "Europe/Madrid",
): string {
  const match = localDateTime
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) {
    throw new Error("Formato de fecha y hora local no válido (esperado YYYY-MM-DDTHH:mm).");
  }

  const [, y, m, d, hh, mm, ss = "00"] = match;
  const wallUtc = Date.UTC(
    Number(y),
    Number(m) - 1,
    Number(d),
    Number(hh),
    Number(mm),
    Number(ss),
  );

  const validZone = (() => {
    try {
      Intl.DateTimeFormat("en-US", { timeZone });
      return timeZone;
    } catch (err) {
      void err;
      return "UTC";
    }
  })();

  const firstOffset = getTimeZoneOffsetMs(wallUtc, validZone);
  const firstGuess = wallUtc - firstOffset;
  const secondOffset = getTimeZoneOffsetMs(firstGuess, validZone);
  const finalUtc = wallUtc - secondOffset;

  return new Date(finalUtc).toISOString();
}
