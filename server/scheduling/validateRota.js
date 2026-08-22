import {
  calculateAssignedHours,
  getMaxWeeklyHours,
  hasOverlappingShift,
  hasRequiredRole,
  isEmployeeAvailable,
} from './constraints.js';
import { buildStaffingSlots } from './slots.js';
import {
  parseTimeToMinutes,
  shiftDurationHours,
  toDayKey,
} from './timeUtils.js';

function employeeByName(employees) {
  const map = new Map();
  for (const emp of employees || []) {
    map.set(emp.name, emp);
  }
  return map;
}

function parseShiftLabel(shiftLabel) {
  if (typeof shiftLabel !== 'string') return null;
  const match = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/.exec(shiftLabel.trim());
  if (!match) return null;
  return { startTime: match[1], endTime: match[2] };
}

/**
 * Separate validation pass over a generated rota.
 * Safe to reuse later with OpenAI or hybrid generators.
 */
export function validateGeneratedRota(rota, input) {
  const issues = [];
  const employees = input?.employees || [];
  const availability = input?.availability || {};
  const staffingPatterns = input?.staffingPatterns || [];
  const byName = employeeByName(employees);

  const assignments =
    rota?.assignments ||
    expandScheduleToAssignments(rota?.schedule || [], byName);

  // Malformed times + hard constraints on each assignment
  for (const assignment of assignments) {
    const duration = shiftDurationHours(assignment.startTime, assignment.endTime);
    if (duration === null) {
      issues.push({
        type: 'MALFORMED_SHIFT_TIME',
        employeeName: assignment.employeeName,
        day: assignment.day,
        startTime: assignment.startTime,
        endTime: assignment.endTime,
        message: 'Shift has invalid start/end times.',
      });
      continue;
    }

    const employee = byName.get(assignment.employeeName);
    if (!employee) {
      issues.push({
        type: 'UNKNOWN_EMPLOYEE',
        employeeName: assignment.employeeName,
        message: `Unknown employee "${assignment.employeeName}".`,
      });
      continue;
    }

    if (assignment.role && !hasRequiredRole(employee, assignment.role)) {
      issues.push({
        type: 'ROLE_MISMATCH',
        employeeName: employee.name,
        role: assignment.role,
        message: `${employee.name} does not have role ${assignment.role}.`,
      });
    }

    const shift = {
      day: assignment.day,
      startTime: assignment.startTime,
      endTime: assignment.endTime,
    };

    if (!isEmployeeAvailable(employee, shift, availability)) {
      issues.push({
        type: 'AVAILABILITY_VIOLATION',
        employeeName: employee.name,
        day: assignment.day,
        startTime: assignment.startTime,
        endTime: assignment.endTime,
        message: `${employee.name} is not available for this shift.`,
      });
    }

    // Overlap check against other assignments for this employee
    const others = assignments.filter((a) => a !== assignment);
    if (hasOverlappingShift(employee.name, shift, others)) {
      issues.push({
        type: 'OVERLAPPING_SHIFT',
        employeeName: employee.name,
        day: assignment.day,
        startTime: assignment.startTime,
        endTime: assignment.endTime,
        message: `${employee.name} has overlapping shifts.`,
      });
    }
  }

  // Max weekly hours per employee
  for (const employee of employees) {
    const hours = calculateAssignedHours(employee.name, assignments);
    const maxHours = getMaxWeeklyHours(employee, availability);
    if (Number.isFinite(maxHours) && hours > maxHours + 1e-9) {
      issues.push({
        type: 'MAX_HOURS_EXCEEDED',
        employeeName: employee.name,
        assignedHours: hours,
        maxWeeklyHours: maxHours,
        message: `${employee.name} exceeds maximum weekly hours.`,
      });
    }
  }

  // Staffing coverage: compare filled counts vs required slots
  const requiredSlots = buildStaffingSlots(staffingPatterns);
  const requiredCounts = new Map();
  for (const slot of requiredSlots) {
    const key = `${slot.day}|${slot.startTime}|${slot.endTime}|${slot.role}`;
    requiredCounts.set(key, (requiredCounts.get(key) || 0) + 1);
  }

  const filledCounts = new Map();
  for (const assignment of assignments) {
    const role = assignment.role || byName.get(assignment.employeeName)?.role;
    if (!role) continue;
    const key = `${assignment.day}|${assignment.startTime}|${assignment.endTime}|${role}`;
    filledCounts.set(key, (filledCounts.get(key) || 0) + 1);
  }

  for (const [key, required] of requiredCounts.entries()) {
    const assigned = filledCounts.get(key) || 0;
    if (assigned < required) {
      const [day, startTime, endTime, role] = key.split('|');
      issues.push({
        type: 'UNFILLED_REQUIREMENT',
        day,
        startTime,
        endTime,
        roleId: role,
        required,
        assigned,
        message: `${day} ${startTime}-${endTime} needs ${required} ${role}, filled ${assigned}.`,
      });
    }
  }

  // Also validate schedule rows if present (malformed shift labels)
  for (const row of rota?.schedule || []) {
    if (!toDayKey(row.day)) {
      issues.push({
        type: 'MALFORMED_DAY',
        day: row.day,
        message: `Unrecognized day "${row.day}".`,
      });
    }
    const parsed = parseShiftLabel(row.shift);
    if (!parsed) {
      issues.push({
        type: 'MALFORMED_SHIFT_LABEL',
        day: row.day,
        shift: row.shift,
        message: `Unrecognized shift label "${row.shift}".`,
      });
    } else if (
      parseTimeToMinutes(parsed.startTime) === null ||
      parseTimeToMinutes(parsed.endTime) === null ||
      shiftDurationHours(parsed.startTime, parsed.endTime) === null
    ) {
      issues.push({
        type: 'MALFORMED_SHIFT_TIME',
        day: row.day,
        shift: row.shift,
        message: `Invalid times in shift "${row.shift}".`,
      });
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

function expandScheduleToAssignments(schedule, byName) {
  const assignments = [];
  for (const row of schedule) {
    const parsed = parseShiftLabel(row.shift);
    if (!parsed) continue;
    for (const name of row.assignments || []) {
      const employee = byName.get(name);
      assignments.push({
        employeeName: name,
        role: employee?.role,
        day: row.day,
        startTime: parsed.startTime,
        endTime: parsed.endTime,
      });
    }
  }
  return assignments;
}
