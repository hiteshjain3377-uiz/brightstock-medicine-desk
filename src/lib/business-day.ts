/**
 * Calculates the business day time range based on store operating hours ±3 hours.
 * 
 * If menu_open_time is 10:00 and menu_close_time is 22:00:
 *   Business day = 07:00 to 01:00 (next day)
 * 
 * Falls back to 00:00-23:59:59 if no operating hours are set.
 */
export function getBusinessDayRange(
  date: string, // YYYY-MM-DD
  menuOpenTime?: string | null, // HH:MM:SS or HH:MM
  menuCloseTime?: string | null
): { start: string; end: string } {
  if (!menuOpenTime || !menuCloseTime) {
    const startDate = new Date(`${date}T00:00:00`);
    const endDate = new Date(`${date}T00:00:00`);
    endDate.setHours(23, 59, 59, 999);

    return {
      start: startDate.toISOString(),
      end: endDate.toISOString(),
    };
  }

  // Parse hours from time strings (format: "HH:MM:SS" or "HH:MM")
  const openParts = menuOpenTime.split(":");
  const closeParts = menuCloseTime.split(":");
  
  const openHour = parseInt(openParts[0], 10);
  const openMin = parseInt(openParts[1] || "0", 10);
  const closeHour = parseInt(closeParts[0], 10);
  const closeMin = parseInt(closeParts[1] || "0", 10);

  // Subtract 3 hours from opening
  const startDate = new Date(`${date}T00:00:00`);
  startDate.setHours(openHour - 3, openMin, 0, 0);

  // Add 3 hours to closing
  const endDate = new Date(`${date}T00:00:00`);
  endDate.setHours(closeHour + 3, closeMin, 59, 999);

  return {
    start: startDate.toISOString(),
    end: endDate.toISOString(),
  };
}

/**
 * Fetches the store's operating hours from supabase.
 */
export async function fetchStoreOperatingHours(
  supabase: any,
  storeId: string
): Promise<{ menuOpenTime: string | null; menuCloseTime: string | null }> {
  const { data } = await supabase
    .from("menufy_stores")
    .select("menu_open_time, menu_close_time")
    .eq("id", storeId)
    .single();

  return {
    menuOpenTime: data?.menu_open_time || null,
    menuCloseTime: data?.menu_close_time || null,
  };
}
