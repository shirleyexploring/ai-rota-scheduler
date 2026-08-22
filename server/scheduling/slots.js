import { getEligibleEmployees } from './eligibility.js';
import { formatShiftLabel, shiftDurationHours, toDayName } from './timeUtils.js';

/**
 * Expand staffing patterns into individual required staffing slots.
 * Example: Monday 08:00-12:00 Barista x2 → two slots.
 */
export function buildStaffingSlots(staffingPatterns) {
  const slots = [];

  for (const pattern of staffingPatterns || []) {
    const days = pattern.days || [];
    for (const day of days) {
      for (const period of pattern.timePeriods || []) {
        const startTime = period.startTime;
        const endTime = period.endTime;
        if (!startTime || !endTime || shiftDurationHours(startTime, endTime) === null) {
          continue;
        }

        const requirements = period.requirements || {};
        for (const [role, rawCount] of Object.entries(requirements)) {
          const count = parseInt(rawCount, 10);
          if (!Number.isFinite(count) || count <= 0) continue;

          for (let i = 0; i < count; i += 1) {
            slots.push({
              day: toDayName(day),
              startTime,
              endTime,
              role,
              requirementIndex: i,
              requiredCount: count,
            });
          }
        }
      }
    }
  }

  return slots;
}

/**
 * Sort harder-to-fill slots first:
 * fewer role-eligible available employees, then longer shifts, then day/time/role.
 */
export function sortSlotsByDifficulty(slots, employees, availabilityByName) {
  return [...slots].sort((a, b) => {
    const eligibleA = getEligibleEmployees(a, employees, [], availabilityByName).length;
    const eligibleB = getEligibleEmployees(b, employees, [], availabilityByName).length;
    if (eligibleA !== eligibleB) return eligibleA - eligibleB;

    const durationA = shiftDurationHours(a.startTime, a.endTime) ?? 0;
    const durationB = shiftDurationHours(b.startTime, b.endTime) ?? 0;
    if (durationA !== durationB) return durationB - durationA;

    const dayCmp = a.day.localeCompare(b.day);
    if (dayCmp !== 0) return dayCmp;

    const startCmp = a.startTime.localeCompare(b.startTime);
    if (startCmp !== 0) return startCmp;

    const endCmp = a.endTime.localeCompare(b.endTime);
    if (endCmp !== 0) return endCmp;

    const roleCmp = a.role.localeCompare(b.role);
    if (roleCmp !== 0) return roleCmp;

    return a.requirementIndex - b.requirementIndex;
  });
}

/**
 * Group assignments into the UI schedule shape:
 * [{ day, shift: "HH:MM-HH:MM", assignments: [names...] }]
 */
export function buildScheduleFromAssignments(assignments) {
  const groups = new Map();

  for (const assignment of assignments) {
    const key = `${assignment.day}|${assignment.startTime}|${assignment.endTime}`;
    if (!groups.has(key)) {
      groups.set(key, {
        day: assignment.day,
        shift: formatShiftLabel(assignment.startTime, assignment.endTime),
        startTime: assignment.startTime,
        endTime: assignment.endTime,
        assignments: [],
      });
    }
    groups.get(key).assignments.push(assignment.employeeName);
  }

  const schedule = [...groups.values()].map(({ day, shift, startTime, endTime, assignments: names }) => {
    // Stable, readable order within a shift
    const uniqueSorted = [...new Set(names)].sort((a, b) => a.localeCompare(b));
    return { day, shift, startTime, endTime, assignments: uniqueSorted };
  });

  schedule.sort((a, b) => {
    const dayCmp = a.day.localeCompare(b.day);
    if (dayCmp !== 0) return dayCmp;
    return a.startTime.localeCompare(b.startTime);
  });

  // Strip internal fields used only for sorting
  return schedule.map(({ day, shift, assignments: names }) => ({
    day,
    shift,
    assignments: names,
  }));
}

/**
 * Aggregate unfilled slots into manager-facing warnings.
 */
export function buildUnfilledWarnings(unfilledSlots) {
  const aggregates = new Map();

  for (const slot of unfilledSlots) {
    const key = `${slot.day}|${slot.startTime}|${slot.endTime}|${slot.role}`;
    if (!aggregates.has(key)) {
      aggregates.set(key, {
        type: 'UNFILLED_REQUIREMENT',
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        roleId: slot.role,
        required: slot.requiredCount,
        assigned: 0,
      });
    }
  }

  // assigned = required - unfilled count for that key
  const unfilledCounts = new Map();
  for (const slot of unfilledSlots) {
    const key = `${slot.day}|${slot.startTime}|${slot.endTime}|${slot.role}`;
    unfilledCounts.set(key, (unfilledCounts.get(key) || 0) + 1);
  }

  const warnings = [];
  for (const [key, warning] of aggregates.entries()) {
    const unfilled = unfilledCounts.get(key) || 0;
    warnings.push({
      ...warning,
      assigned: Math.max(0, warning.required - unfilled),
    });
  }

  warnings.sort((a, b) => {
    const dayCmp = a.day.localeCompare(b.day);
    if (dayCmp !== 0) return dayCmp;
    const startCmp = a.startTime.localeCompare(b.startTime);
    if (startCmp !== 0) return startCmp;
    return a.roleId.localeCompare(b.roleId);
  });

  return warnings;
}

export function formatWarningMessage(warning) {
  const roleLabel =
    warning.required === 1 ? warning.roleId : `${warning.roleId}s`;
  return `${warning.day} ${warning.startTime}-${warning.endTime} needs ${warning.required} ${roleLabel}, but only ${warning.assigned} available staff could be assigned.`;
}
