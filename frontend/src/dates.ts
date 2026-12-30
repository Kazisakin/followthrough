const DAY = 86_400_000;
const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** "2026-12-18" as "December 18", or "December 18, 2026" with the year. */
export const showDate = (iso: string, withYear = false) =>
  new Date(at(iso)).toLocaleDateString("en-US", { month: "long", day: "numeric", year: withYear ? "numeric" : undefined, timeZone: "UTC" });
export const shortDate = (iso: string) => new Date(at(iso)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const daysFrom = (from: string, to: string) => Math.round((at(to) - at(from)) / DAY);
export const plusDays = (iso: string, days: number) => new Date(at(iso) + days * DAY).toISOString().slice(0, 10);
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");
/** "Revised grading plan, sheet C-201" becomes "Revised grading plan". */
export const shortName = (item: string) => item.split(/,| \(/)[0]!;
