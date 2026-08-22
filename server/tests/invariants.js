import assert from 'node:assert/strict';
import { buildStaffingSlots } from '../scheduling/slots.js';
import { validateGeneratedRota } from '../scheduling/validateRota.js';

/** Hard constraint issue types that a correct generator must never produce. */
const HARD_VIOLATION_TYPES = new Set([
  'MALFORMED_SHIFT_TIME',
  'UNKNOWN_EMPLOYEE',
  'ROLE_MISMATCH',
  'AVAILABILITY_VIOLATION',
  'OVERLAPPING_SHIFT',
  'MAX_HOURS_EXCEEDED',
  'MALFORMED_DAY',
  'MALFORMED_SHIFT_LABEL',
]);

function slotKey(day, startTime, endTime, role) {
  return `${day}|${startTime}|${endTime}|${role}`;
}

/**
 * Count required headcount per day/time/role using the project's slot expansion.
 */
function requiredCountsFromPatterns(staffingPatterns) {
  const counts = new Map();
  for (const slot of buildStaffingSlots(staffingPatterns)) {
    const key = slotKey(slot.day, slot.startTime, slot.endTime, slot.role);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

/**
 * Count filled headcount from assignments when present, otherwise from schedule rows.
 */
function filledCountsFromRota(rota, employees) {
  const byName = new Map((employees || []).map((e) => [e.name, e]));
  const counts = new Map();

  if (Array.isArray(rota?.assignments) && rota.assignments.length > 0) {
    for (const assignment of rota.assignments) {
      const role = assignment.role || byName.get(assignment.employeeName)?.role;
      if (!role) continue;
      const key = slotKey(
        assignment.day,
        assignment.startTime,
        assignment.endTime,
        role
      );
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }

  for (const row of rota?.schedule || []) {
    const match = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/.exec(row.shift || '');
    if (!match) continue;
    const [, startTime, endTime] = match;
    for (const name of row.assignments || []) {
      const role = byName.get(name)?.role;
      if (!role) continue;
      const key = slotKey(row.day, startTime, endTime, role);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  return counts;
}

function warningKey(warning) {
  return slotKey(warning.day, warning.startTime, warning.endTime, warning.roleId);
}

/**
 * Assert core hard invariants on a generated rota.
 * Uses validateGeneratedRota + buildStaffingSlots — does not re-implement scheduling.
 */
export function assertRotaInvariants(rota, input) {
  assert.ok(rota, 'rota result is required');
  assert.ok(input, 'input is required');

  const employees = input.employees || [];
  const staffingPatterns = input.staffingPatterns || [];
  const employeeNames = new Set(employees.map((e) => e.name));

  // Reuse the project's validator for hard constraint checks on the result.
  const validation = validateGeneratedRota(rota, input);
  for (const issue of validation.issues || []) {
    assert.ok(
      !HARD_VIOLATION_TYPES.has(issue.type),
      `unexpected hard violation ${issue.type}: ${issue.message}`
    );
  }

  // Assignments (when present) must reference known employees and valid roles.
  for (const assignment of rota.assignments || []) {
    assert.ok(
      employeeNames.has(assignment.employeeName),
      `unknown employee in assignment: ${assignment.employeeName}`
    );
    const emp = employees.find((e) => e.name === assignment.employeeName);
    if (assignment.role) {
      assert.equal(
        emp.role,
        assignment.role,
        `${assignment.employeeName} assigned as ${assignment.role} but has role ${emp.role}`
      );
    }
  }

  // Schedule rows must not list the same employee twice in one staffing slot.
  for (const row of rota.schedule || []) {
    const names = row.assignments || [];
    assert.equal(
      names.length,
      new Set(names).size,
      `duplicate employee in schedule slot ${row.day} ${row.shift}`
    );
    for (const name of names) {
      assert.ok(employeeNames.has(name), `unknown employee in schedule: ${name}`);
    }
  }

  // Coverage: never over-assign; shortages must appear as UNFILLED_REQUIREMENT warnings.
  const required = requiredCountsFromPatterns(staffingPatterns);
  const filled = filledCountsFromRota(rota, employees);
  const unfilledWarnings = (rota.warnings || []).filter(
    (w) => w.type === 'UNFILLED_REQUIREMENT'
  );
  const warningsByKey = new Map(unfilledWarnings.map((w) => [warningKey(w), w]));

  for (const [key, requiredCount] of required.entries()) {
    const assignedCount = filled.get(key) || 0;
    assert.ok(
      assignedCount <= requiredCount,
      `over-assigned ${key}: assigned ${assignedCount}, required ${requiredCount}`
    );

    if (assignedCount < requiredCount) {
      const warning = warningsByKey.get(key);
      assert.ok(
        warning,
        `missing UNFILLED_REQUIREMENT warning for underfilled slot ${key}`
      );
      assert.equal(
        warning.required,
        requiredCount,
        `warning.required mismatch for ${key}`
      );
      assert.equal(
        warning.assigned,
        assignedCount,
        `warning.assigned mismatch for ${key}`
      );
    } else {
      assert.ok(
        !warningsByKey.has(key),
        `unexpected UNFILLED_REQUIREMENT warning for fully filled slot ${key}`
      );
    }
  }

  // No fabricated coverage: every filled key must correspond to a required slot.
  for (const key of filled.keys()) {
    assert.ok(
      required.has(key),
      `assignment/schedule entry does not match any required staffing slot: ${key}`
    );
  }

  // Warnings should only describe required slots.
  for (const warning of unfilledWarnings) {
    const key = warningKey(warning);
    assert.ok(
      required.has(key),
      `warning references unknown staffing slot: ${key}`
    );
  }
}
