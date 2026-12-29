/** The months of "PCR of the month" (lib/pcrMonth.ts); apart, because pages in the browser need them too. */
export const FIRST_MONTH = "2027-01";
export const LIKES_TO_WIN = 5;

const ym = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" });
/** "2027-01", New York's */
export const monthOf = (at: number) => ym.format(at).slice(0, 7);
export const nextMonth = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 1)).toISOString().slice(0, 7);
/** "January 2027" */
export const monthName = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
/** the month being run for now */
export const openMonth = (now: number) => (monthOf(now) < FIRST_MONTH ? FIRST_MONTH : monthOf(now));
