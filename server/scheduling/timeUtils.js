/** Convert "HH:MM" to minutes since midnight. Returns null if invalid. */
export function parseTimeToMinutes(time) {
  if (typeof time !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

/** Duration of a shift in hours. Returns null if times are invalid or end <= start. */
export function shiftDurationHours(startTime, endTime) {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null || end <= start) return null;
  return (end - start) / 60;
}

/** True if [aStart, aEnd) overlaps [bStart, bEnd). Adjacent times do not overlap. */
export function timesOverlap(aStart, aEnd, bStart, bEnd) {
  const aS = parseTimeToMinutes(aStart);
  const aE = parseTimeToMinutes(aEnd);
  const bS = parseTimeToMinutes(bStart);
  const bE = parseTimeToMinutes(bEnd);
  if ([aS, aE, bS, bE].includes(null) || aE <= aS || bE <= bS) return false;
  return aS < bE && bS < aE;
}

/**
 * True if the availability window fully covers the shift.
 * Exact boundary matches (avail start == shift start, avail end == shift end) are allowed.
 */
export function windowCoversShift(availStart, availEnd, shiftStart, shiftEnd) {
  const aS = parseTimeToMinutes(availStart);
  const aE = parseTimeToMinutes(availEnd);
  const sS = parseTimeToMinutes(shiftStart);
  const sE = parseTimeToMinutes(shiftEnd);
  if ([aS, aE, sS, sE].includes(null) || aE <= aS || sE <= sS) return false;
  return aS <= sS && aE >= sE;
}

export function formatShiftLabel(startTime, endTime) {
  return `${startTime}-${endTime}`;
}

export const DAY_KEYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function toDayKey(day) {
  if (!day || typeof day !== 'string') return null;
  const lower = day.trim().toLowerCase();
  return DAY_KEYS.includes(lower) ? lower : null;
}

export function toDayName(day) {
  const key = toDayKey(day);
  if (!key) return day;
  return DAY_NAMES[DAY_KEYS.indexOf(key)];
}
