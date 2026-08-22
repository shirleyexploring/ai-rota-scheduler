import {
  shiftDurationHours,
  timesOverlap,
  toDayKey,
  windowCoversShift,
} from './timeUtils.js';

export function hasRequiredRole(employee, role) {
  return Boolean(employee && employee.role === role);
}

export function getEmployeeAvailabilityRecord(employee, availabilityByName) {
  if (!employee?.name || !availabilityByName) return null;
  return availabilityByName[employee.name] || null;
}

/**
 * Employee must have at least one availability window that fully covers the shift
 * on the given day. Empty day arrays mean unavailable.
 */
export function isEmployeeAvailable(employee, shift, availabilityByName) {
  const record = getEmployeeAvailabilityRecord(employee, availabilityByName);
  if (!record) return false;

  const dayKey = toDayKey(shift.day);
  if (!dayKey) return false;

  const periods = record.availability?.[dayKey] || [];
  if (!Array.isArray(periods) || periods.length === 0) return false;

  return periods.some((period) =>
    windowCoversShift(period.startTime, period.endTime, shift.startTime, shift.endTime)
  );
}

export function calculateAssignedHours(employeeId, assignments) {
  if (!assignments?.length) return 0;
  return assignments
    .filter((a) => a.employeeName === employeeId)
    .reduce((sum, a) => {
      const hours = shiftDurationHours(a.startTime, a.endTime);
      return sum + (hours ?? 0);
    }, 0);
}

export function countAssignedShifts(employeeId, assignments) {
  if (!assignments?.length) return 0;
  return assignments.filter((a) => a.employeeName === employeeId).length;
}

export function hasOverlappingShift(employeeId, shift, assignments) {
  if (!assignments?.length) return false;
  const dayKey = toDayKey(shift.day);
  return assignments.some((a) => {
    if (a.employeeName !== employeeId) return false;
    if (toDayKey(a.day) !== dayKey) return false;
    return timesOverlap(a.startTime, a.endTime, shift.startTime, shift.endTime);
  });
}

export function getMaxWeeklyHours(employee, availabilityByName) {
  const record = getEmployeeAvailabilityRecord(employee, availabilityByName);
  if (!record) return Infinity;
  const raw = record.maxWeeklyHours;
  if (raw === '' || raw === null || raw === undefined) return Infinity;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : Infinity;
}

export function getTargetWeeklyHours(employee, availabilityByName) {
  const record = getEmployeeAvailabilityRecord(employee, availabilityByName);
  if (!record) return 0;
  const raw = record.targetWeeklyHours;
  if (raw === '' || raw === null || raw === undefined) return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function wouldExceedWeeklyHours(employee, shift, assignments, availabilityByName) {
  const duration = shiftDurationHours(shift.startTime, shift.endTime);
  if (duration === null) return true;
  const maxHours = getMaxWeeklyHours(employee, availabilityByName);
  if (!Number.isFinite(maxHours)) return false;
  const assigned = calculateAssignedHours(employee.name, assignments);
  return assigned + duration > maxHours + 1e-9;
}
