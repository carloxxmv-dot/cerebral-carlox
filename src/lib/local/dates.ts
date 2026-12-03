export function madridDay(iso?: string | Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(
    iso ? new Date(iso) : new Date(),
  );
}
export function madridToIso(day: string, time: string): string {
  const guess = new Date(`${day}T${time}:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Madrid",
    timeZoneName: "shortOffset",
  }).formatToParts(guess);
  const offset = Number(
    parts.find((p) => p.type === "timeZoneName")?.value.replace("GMT", "") || 0,
  );
  return new Date(guess.getTime() - offset * 3600000).toISOString();
}
