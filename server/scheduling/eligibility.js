import {
  calculateAssignedHours,
  countAssignedShifts,
  getTargetWeeklyHours,
  hasOverlappingShift,
  hasRequiredRole,
  isEmployeeAvailable,
  wouldExceedWeeklyHours,
} from './constraints.js';

/**
 * Employees who can take this shift under all hard constraints.
 */
export function getEligibleEmployees(shift, employees, assignments, availabilityByName) {
  return (employees || []).filter((employee) => {
    if (!hasRequiredRole(employee, shift.role)) return false;
    if (!isEmployeeAvailable(employee, shift, availabilityByName)) return false;
    if (hasOverlappingShift(employee.name, shift, assignments)) return false;
    if (wouldExceedWeeklyHours(employee, shift, assignments, availabilityByName)) {
      return false;
    }
    return true;
  });
}

/**
 * Deterministic fairness ranking:
 * 1. Prefer employees currently below their target weekly hours
 * 2. Prefer fewer currently assigned hours
 * 3. Prefer fewer assigned shifts
 * 4. Stable tie-break by employee name
 */
export function rankEligibleEmployees(employees, assignments, availabilityByName) {
  return [...employees].sort((a, b) => {
    const hoursA = calculateAssignedHours(a.name, assignments);
    const hoursB = calculateAssignedHours(b.name, assignments);
    const targetA = getTargetWeeklyHours(a, availabilityByName);
    const targetB = getTargetWeeklyHours(b, availabilityByName);

    const belowTargetA = hoursA < targetA ? 0 : 1;
    const belowTargetB = hoursB < targetB ? 0 : 1;
    if (belowTargetA !== belowTargetB) return belowTargetA - belowTargetB;

    if (hoursA !== hoursB) return hoursA - hoursB;

    const shiftsA = countAssignedShifts(a.name, assignments);
    const shiftsB = countAssignedShifts(b.name, assignments);
    if (shiftsA !== shiftsB) return shiftsA - shiftsB;

    return a.name.localeCompare(b.name);
  });
}
