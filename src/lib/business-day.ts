import { cq, ck } from "@/lib/offline/cached-query";
/**
 * Calculates the business day time range.
 *
 * Two modes:
 *  1. Reset-time mode (preferred when the store sets `business_day_reset_time`):
 *     Business day window = [date @ resetTime IST, next-day @ resetTime IST).
 *     A reset of 00:00 behaves like a normal calendar day (24h).
 *
 *  2. Operating-hours mode (legacy fallback when only menu_open/close are set):
 *     catalog_open_time - 3h  →  catalog_close_time + 3h
 *
 *  3. Final fallback: 00:00 – 23:59:59 of the given date (local).
 */

const IST_OFFSET_MINUTES = 330; // +05:30

/** Returns the YYYY-MM-DD of "now" in IST. */
export function getIstDateString(now: Date = new Date()): string {
  const istMs = now.getTime() + IST_OFFSET_MINUTES * 60_000;
  return new Date(istMs).toISOString().slice(0, 10);
}

/** Build a UTC ISO timestamp for a given IST wall-clock date+time. */
function istWallClockToIso(date: string, hhmm: string): string {
  const [h = "0", m = "0"] = hhmm.split(":");
  // `${date}T${HH:MM}:00+05:30` is parsed as IST then converted to UTC.
  const hh = String(parseInt(h, 10)).padStart(2, "0");
  const mm = String(parseInt(m, 10)).padStart(2, "0");
  return new Date(`${date}T${hh}:${mm}:00+05:30`).toISOString();
}

/**
 * Returns the IST date string for the business day that "now" currently
 * belongs to, given the store's reset time. E.g. if reset is 05:00 IST
 * and it's 03:00 IST on Jun 2, the business day is "Jun 1".
 */
export function getCurrentBusinessDate(
  resetTime?: string | null,
  now: Date = new Date(),
): string {
  const today = getIstDateString(now);
  if (!resetTime) return today;
  const [h = "0", m = "0"] = resetTime.split(":");
  const resetMinutes = parseInt(h, 10) * 60 + parseInt(m, 10);
  const istMs = now.getTime() + IST_OFFSET_MINUTES * 60_000;
  const ist = new Date(istMs);
  const nowMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  if (nowMinutes >= resetMinutes) return today;
  // before reset → still belongs to yesterday's business day
  const yest = new Date(istMs - 86_400_000);
  return yest.toISOString().slice(0, 10);
}

export function getBusinessDayRange(
  date: string, // YYYY-MM-DD (IST calendar date when resetTime is used)
  catalogOpenTime?: string | null,
  catalogCloseTime?: string | null,
  resetTime?: string | null,
): { start: string; end: string } {
  // Mode 1: explicit reset time
  if (resetTime) {
    const start = istWallClockToIso(date, resetTime);
    const end = new Date(new Date(start).getTime() + 86_400_000).toISOString();
    return { start, end };
  }

  // Mode 2: operating-hours fallback
  if (catalogOpenTime && catalogCloseTime) {
    const openParts = catalogOpenTime.split(":");
    const closeParts = catalogCloseTime.split(":");
    const openHour = parseInt(openParts[0], 10);
    const openMin = parseInt(openParts[1] || "0", 10);
    const closeHour = parseInt(closeParts[0], 10);
    const closeMin = parseInt(closeParts[1] || "0", 10);

    const startDate = new Date(`${date}T00:00:00`);
    startDate.setHours(openHour - 3, openMin, 0, 0);
    const endDate = new Date(`${date}T00:00:00`);
    endDate.setHours(closeHour + 3, closeMin, 59, 999);

    return { start: startDate.toISOString(), end: endDate.toISOString() };
  }

  // Mode 3: final fallback — full local calendar day
  const startDate = new Date(`${date}T00:00:00`);
  const endDate = new Date(`${date}T00:00:00`);
  endDate.setHours(23, 59, 59, 999);
  return { start: startDate.toISOString(), end: endDate.toISOString() };
}

/**
 * Fetches the store's operating hours + business-day reset time.
 */
export async function fetchStoreOperatingHours(
  supabase: any,
  storeId: string,
): Promise<{
  catalogOpenTime: string | null;
  catalogCloseTime: string | null;
  resetTime: string | null;
}> {
  // Preferred: the store-level column, so every shared link (cash counter,
  // kitchen, orders, analytics) follows the same daily refresh time.
  let data: any = null;
  const withColumn = await cq(ck(storeId, "store:hours"), () => supabase
    .from("medico_stores")
    .select("catalog_open_time, catalog_close_time, business_day_reset_time")
    .eq("id", storeId)
    .maybeSingle(), { fresh: true });

  if (withColumn.error) {
    const fallback = await supabase
      .from("medico_stores")
      .select("catalog_open_time, catalog_close_time")
      .eq("id", storeId)
      .maybeSingle();
    data = fallback.data;
  } else {
    data = withColumn.data;
  }

  let resetTime: string | null = data?.business_day_reset_time
    ? String(data.business_day_reset_time).slice(0, 5)
    : null;

  if (!resetTime && typeof window !== "undefined") {
    resetTime = localStorage.getItem(`business_day_reset_time:${storeId}`);
  }

  // "00:00" means a plain calendar day — treat as no offset.
  if (resetTime === "00:00") resetTime = null;

  return {
    catalogOpenTime: data?.catalog_open_time || null,
    catalogCloseTime: data?.catalog_close_time || null,
    resetTime: resetTime || null,
  };
}

/** Shift a YYYY-MM-DD business date by N days. */
export function shiftBusinessDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type DatePresetKey = "today" | "yesterday" | "7days" | "month" | "year";

/**
 * Converts a quick-filter preset into an absolute UTC timestamp window that
 * respects the store's Daily Refresh Time. "Today" means the current business
 * day (e.g. 02:45 IST → 02:45 IST next day), not the calendar day.
 */
export function getPresetBusinessRange(
  preset: string,
  resetTime?: string | null,
  now: Date = new Date(),
): { start: string; end: string } {
  const bdToday = getCurrentBusinessDate(resetTime, now);
  const dayRange = (d: string) => getBusinessDayRange(d, null, null, resetTime || "00:00");

  switch (preset) {
    case "today":
      return dayRange(bdToday);
    case "yesterday":
      return dayRange(shiftBusinessDate(bdToday, -1));
    case "7days":
      return { start: dayRange(shiftBusinessDate(bdToday, -6)).start, end: dayRange(bdToday).end };
    case "month": {
      const first = `${bdToday.slice(0, 7)}-01`;
      return { start: dayRange(first).start, end: dayRange(bdToday).end };
    }
    case "year": {
      const first = `${bdToday.slice(0, 4)}-01-01`;
      return { start: dayRange(first).start, end: dayRange(bdToday).end };
    }
    default:
      return dayRange(bdToday);
  }
}
