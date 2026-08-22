import { getEligibleEmployees, rankEligibleEmployees } from './eligibility.js';
import {
  buildScheduleFromAssignments,
  buildStaffingSlots,
  buildUnfilledWarnings,
  formatWarningMessage,
  sortSlotsByDifficulty,
} from './slots.js';
import { validateGeneratedRota } from './validateRota.js';

/**
 * Deterministic rota generator.
 * Returns { schedule, assignments, warnings, validation }.
 */
export function generateRota(input) {
  const employees = input?.employees || [];
  const staffingPatterns = input?.staffingPatterns || [];
  const availability = input?.availability || {};

  const slots = buildStaffingSlots(staffingPatterns);
  const orderedSlots = sortSlotsByDifficulty(slots, employees, availability);

  const assignments = [];
  const unfilledSlots = [];

  for (const slot of orderedSlots) {
    const eligible = getEligibleEmployees(slot, employees, assignments, availability);
    if (eligible.length === 0) {
      unfilledSlots.push(slot);
      continue;
    }

    const ranked = rankEligibleEmployees(eligible, assignments, availability);
    const chosen = ranked[0];

    assignments.push({
      employeeName: chosen.name,
      role: slot.role,
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
    });
  }

  const schedule = buildScheduleFromAssignments(assignments);
  const warnings = buildUnfilledWarnings(unfilledSlots).map((warning) => ({
    ...warning,
    message: formatWarningMessage(warning),
  }));

  const validation = validateGeneratedRota(
    { schedule, assignments, warnings },
    { employees, staffingPatterns, availability }
  );

  return {
    schedule,
    assignments,
    warnings,
    validation,
  };
}
