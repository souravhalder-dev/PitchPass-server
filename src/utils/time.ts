/**
 * Convert "HH:mm" string to integer minutes since midnight.
 */
export function timeToMinutes(time: string): number {
  const [hoursStr, minutesStr] = time.split(":");
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  return hours * 60 + minutes;
}

/**
 * Check whether two half-open time ranges [startA, endA) and [startB, endB) overlap.
 */
export function doTimeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const aStart = timeToMinutes(startA);
  const aEnd = timeToMinutes(endA);
  const bStart = timeToMinutes(startB);
  const bEnd = timeToMinutes(endB);
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Return YYYY-MM-DD for today in UTC-normalized comparison form.
 */
export function getTodayDateString(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * Check if a booking date + start time is in the past relative to current server time.
 */
export function isSlotInPast(bookingDate: string, startTime: string): boolean {
  const slotDateTime = new Date(`${bookingDate}T${startTime}:00`);
  return slotDateTime.getTime() < Date.now();
}

/**
 * Generate hourly slot labels between openTime and closeTime (e.g., "06:00" .. "22:00").
 */
export function generateHourlySlots(openTime: string, closeTime: string): Array<{
  startTime: string;
  endTime: string;
}> {
  const startMinutes = timeToMinutes(openTime);
  const endMinutes = timeToMinutes(closeTime);
  const slots: Array<{ startTime: string; endTime: string }> = [];

  for (let current = startMinutes; current + 60 <= endMinutes; current += 60) {
    const end = current + 60;
    slots.push({
      startTime: `${String(Math.floor(current / 60)).padStart(2, "0")}:${String(current % 60).padStart(2, "0")}`,
      endTime: `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`,
    });
  }

  return slots;
}
