import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateRota } from '../scheduling/generateRota.js';
import { validateGeneratedRota } from '../scheduling/validateRota.js';
import {
  hasRequiredRole,
  isEmployeeAvailable,
  hasOverlappingShift,
  wouldExceedWeeklyHours,
} from '../scheduling/constraints.js';
import { windowCoversShift } from '../scheduling/timeUtils.js';
import {
  availabilityRecord,
  employee,
  fullyStaffableWorkplace,
  independentDaysPeriods,
  insufficientStaffing,
  pattern,
  period,
  restrictedAvailability,
  weeklyHoursConstraint,
  withDay,
  withDays,
} from './fixtures.js';
import { assertRotaInvariants } from './invariants.js';

describe('time boundaries', () => {
  it('allows availability that exactly matches shift start/end', () => {
    assert.equal(windowCoversShift('08:00', '12:00', '08:00', '12:00'), true);
  });

  it('rejects availability that starts after shift start', () => {
    assert.equal(windowCoversShift('08:30', '12:00', '08:00', '12:00'), false);
  });

  it('rejects availability that ends before shift end', () => {
    assert.equal(windowCoversShift('08:00', '11:30', '08:00', '12:00'), false);
  });
});

describe('hard constraints helpers', () => {
  const sarah = employee('Sarah', 'Barista');
  const availability = {
    Sarah: availabilityRecord({
      targetWeeklyHours: '25',
      maxWeeklyHours: '30',
      availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
    }),
  };

  it('rejects wrong role', () => {
    assert.equal(hasRequiredRole(sarah, 'Shift Leader'), false);
    assert.equal(hasRequiredRole(sarah, 'Barista'), true);
  });

  it('rejects unavailable employee for a shift', () => {
    const shift = { day: 'Monday', startTime: '08:00', endTime: '12:00' };
    assert.equal(isEmployeeAvailable(sarah, shift, availability), true);

    const earlyShift = { day: 'Monday', startTime: '07:00', endTime: '11:00' };
    assert.equal(isEmployeeAvailable(sarah, earlyShift, availability), false);
  });

  it('rejects employee with no availability on that day', () => {
    const tuesdayShift = { day: 'Tuesday', startTime: '08:00', endTime: '12:00' };
    assert.equal(isEmployeeAvailable(sarah, tuesdayShift, availability), false);
  });

  it('detects overlapping shifts', () => {
    const assignments = [
      {
        employeeName: 'Sarah',
        day: 'Monday',
        startTime: '08:00',
        endTime: '12:00',
      },
    ];
    const overlapping = { day: 'Monday', startTime: '10:00', endTime: '14:00' };
    const adjacent = { day: 'Monday', startTime: '12:00', endTime: '16:00' };

    assert.equal(hasOverlappingShift('Sarah', overlapping, assignments), true);
    assert.equal(hasOverlappingShift('Sarah', adjacent, assignments), false);
  });

  it('allows a shift that exactly reaches max weekly hours and rejects one that exceeds', () => {
    // Already assigned 26h; max 30h → 4h OK, 5h not OK.
    const assignments = [
      {
        employeeName: 'Sarah',
        day: 'Monday',
        startTime: '08:00',
        endTime: '18:00', // 10h
      },
      {
        employeeName: 'Sarah',
        day: 'Tuesday',
        startTime: '08:00',
        endTime: '18:00', // 10h
      },
      {
        employeeName: 'Sarah',
        day: 'Wednesday',
        startTime: '08:00',
        endTime: '14:00', // 6h → 26h total
      },
    ];
    const fourHour = { day: 'Thursday', startTime: '08:00', endTime: '12:00' };
    const fiveHour = { day: 'Thursday', startTime: '08:00', endTime: '13:00' };

    assert.equal(
      wouldExceedWeeklyHours(sarah, fourHour, assignments, availability),
      false
    );
    assert.equal(
      wouldExceedWeeklyHours(sarah, fiveHour, assignments, availability),
      true
    );
  });

  it('prevents exceeding max weekly hours when already at the cap', () => {
    const assignments = [
      {
        employeeName: 'Sarah',
        day: 'Monday',
        startTime: '08:00',
        endTime: '18:00', // 10h
      },
      {
        employeeName: 'Sarah',
        day: 'Tuesday',
        startTime: '08:00',
        endTime: '18:00', // 10h
      },
      {
        employeeName: 'Sarah',
        day: 'Wednesday',
        startTime: '08:00',
        endTime: '18:00', // 10h → 30h total
      },
    ];
    const nextShift = { day: 'Thursday', startTime: '08:00', endTime: '12:00' };
    assert.equal(
      wouldExceedWeeklyHours(sarah, nextShift, assignments, availability),
      true
    );
  });
});

describe('generateRota scenarios', () => {
  it('assigns only available employee for early shift (Sarah vs Alice example)', () => {
    const input = restrictedAvailability();
    const result = generateRota(input);
    assertRotaInvariants(result, input);

    const morning = result.assignments.find(
      (a) => a.startTime === '08:00' && a.endTime === '12:00'
    );
    const afternoon = result.assignments.find(
      (a) => a.startTime === '12:00' && a.endTime === '16:00'
    );

    assert.equal(morning.employeeName, 'Sarah');
    assert.ok(afternoon);
    // After morning, Sarah has 4h (below 25), Alice has 0h (below 20).
    // Both eligible for afternoon; fewest hours wins → Alice.
    assert.equal(afternoon.employeeName, 'Alice');
    assert.equal(result.warnings.length, 0);
  });

  it('does not assign employee with wrong role', () => {
    const employees = [employee('Sam', 'Cafe Assistant')];
    const staffingPatterns = [
      pattern(['Monday'], [period('08:00', '12:00', { Barista: '1' })]),
    ];
    const availability = {
      Sam: availabilityRecord({
        availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
      }),
    };
    const input = { employees, staffingPatterns, availability };

    const result = generateRota(input);
    assertRotaInvariants(result, input);
    assert.equal(result.assignments.length, 0);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].type, 'UNFILLED_REQUIREMENT');
    assert.equal(result.warnings[0].assigned, 0);
    assert.equal(result.warnings[0].required, 1);
  });

  it('does not assign an employee on a day with empty availability', () => {
    const employees = [employee('Sarah', 'Barista')];
    const staffingPatterns = [
      pattern(['Tuesday'], [period('08:00', '12:00', { Barista: '1' })]),
    ];
    const availability = {
      Sarah: availabilityRecord({
        availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
      }),
    };
    const input = { employees, staffingPatterns, availability };

    const result = generateRota(input);
    assertRotaInvariants(result, input);
    assert.equal(result.assignments.length, 0);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].day, 'Tuesday');
    assert.equal(result.warnings[0].assigned, 0);
  });

  it('does not assign when employee would exceed max weekly hours', () => {
    const input = weeklyHoursConstraint();
    const result = generateRota(input);
    assertRotaInvariants(result, input);

    // 24 max / 8h shifts → at most 3 assignments
    assert.equal(result.assignments.length, 3);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].type, 'UNFILLED_REQUIREMENT');
  });

  it('respects exact max weekly hours boundary when generating', () => {
    // Mon 10h + Tue 10h + Wed 6h = 26h; Thu 4h reaches max 30; Fri 5h must be rejected.
    const employees = [employee('Sarah', 'Barista')];
    const staffingPatterns = [
      pattern(['Monday'], [period('08:00', '18:00', { Barista: '1' })]),
      pattern(['Tuesday'], [period('08:00', '18:00', { Barista: '1' })]),
      pattern(['Wednesday'], [period('08:00', '14:00', { Barista: '1' })]),
      pattern(['Thursday'], [period('08:00', '12:00', { Barista: '1' })]),
      pattern(['Friday'], [period('08:00', '13:00', { Barista: '1' })]),
    ];
    const availability = {
      Sarah: availabilityRecord({
        targetWeeklyHours: '25',
        maxWeeklyHours: '30',
        availability: withDays({
          monday: [{ startTime: '08:00', endTime: '18:00' }],
          tuesday: [{ startTime: '08:00', endTime: '18:00' }],
          wednesday: [{ startTime: '08:00', endTime: '18:00' }],
          thursday: [{ startTime: '08:00', endTime: '18:00' }],
          friday: [{ startTime: '08:00', endTime: '18:00' }],
        }),
      }),
    };
    const input = { employees, staffingPatterns, availability };

    const result = generateRota(input);
    assertRotaInvariants(result, input);

    const days = result.assignments.map((a) => a.day).sort();
    assert.deepEqual(days, ['Monday', 'Thursday', 'Tuesday', 'Wednesday']);
    assert.ok(
      !result.assignments.some((a) => a.day === 'Friday'),
      '5h Friday shift must not be assigned after reaching 30h'
    );
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].day, 'Friday');
  });

  it('prevents overlapping assignments for the same employee', () => {
    const employees = [employee('Sarah', 'Barista')];
    const staffingPatterns = [
      pattern(
        ['Monday'],
        [
          period('08:00', '14:00', { Barista: '1' }),
          period('12:00', '16:00', { Barista: '1' }),
        ]
      ),
    ];
    const availability = {
      Sarah: availabilityRecord({
        maxWeeklyHours: '40',
        availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
      }),
    };
    const input = { employees, staffingPatterns, availability };

    const result = generateRota(input);
    assertRotaInvariants(result, input);
    assert.equal(result.assignments.length, 1);
    assert.equal(result.warnings.length, 1);
  });

  it('allows adjacent non-overlapping shifts for the same employee', () => {
    const employees = [employee('Sarah', 'Barista')];
    const staffingPatterns = [
      pattern(
        ['Monday'],
        [
          period('08:00', '12:00', { Barista: '1' }),
          period('12:00', '16:00', { Barista: '1' }),
        ]
      ),
    ];
    const availability = {
      Sarah: availabilityRecord({
        maxWeeklyHours: '40',
        availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
      }),
    };
    const input = { employees, staffingPatterns, availability };

    const result = generateRota(input);
    assertRotaInvariants(result, input);
    assert.equal(result.assignments.length, 2);
    assert.equal(result.warnings.length, 0);
  });

  it('allocates fairly between two eligible employees', () => {
    const employees = [
      employee('Alice', 'Barista'),
      employee('Bob', 'Barista'),
    ];
    const staffingPatterns = [
      pattern(
        ['Monday', 'Tuesday'],
        [period('09:00', '13:00', { Barista: '1' })]
      ),
    ];
    const availability = {
      Alice: availabilityRecord({
        availability: withDays({
          monday: [{ startTime: '08:00', endTime: '18:00' }],
          tuesday: [{ startTime: '08:00', endTime: '18:00' }],
        }),
      }),
      Bob: availabilityRecord({
        availability: withDays({
          monday: [{ startTime: '08:00', endTime: '18:00' }],
          tuesday: [{ startTime: '08:00', endTime: '18:00' }],
        }),
      }),
    };
    const input = { employees, staffingPatterns, availability };

    const result = generateRota(input);
    assertRotaInvariants(result, input);
    const names = result.assignments.map((a) => a.employeeName).sort();
    // Both below target with 0 hours; name tie-break gives Alice Monday,
    // then Bob has fewer hours for Tuesday.
    assert.deepEqual(names, ['Alice', 'Bob']);
    assert.equal(result.warnings.length, 0);
  });

  it('returns warnings for unfilled staffing requirements without failing', () => {
    const input = insufficientStaffing();
    const result = generateRota(input);
    assertRotaInvariants(result, input);

    assert.equal(result.assignments.length, 1);
    assert.equal(result.schedule.length, 1);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].required, 3);
    assert.equal(result.warnings[0].assigned, 1);
    assert.match(
      result.warnings[0].message,
      /Monday 07:00-11:00 needs 3 Baristas, but only 1 available staff could be assigned/
    );
  });

  it('produces a fully valid rota when staffing can be met', () => {
    const input = fullyStaffableWorkplace();
    const result = generateRota(input);
    assertRotaInvariants(result, input);

    assert.equal(result.assignments.length, 3);
    assert.equal(result.warnings.length, 0);
    assert.equal(result.validation.valid, true);
    assert.deepEqual(result.schedule[0].assignments.sort(), ['Lee', 'Sarah', 'Tom']);
  });

  it('fills multiple required employees for the same role/time period', () => {
    const employees = [
      employee('Alice', 'Barista'),
      employee('Bob', 'Barista'),
      employee('Cara', 'Barista'),
    ];
    const staffingPatterns = [
      pattern(['Friday'], [period('10:00', '14:00', { Barista: '2' })]),
    ];
    const availability = {
      Alice: availabilityRecord({
        availability: withDay('friday', [{ startTime: '08:00', endTime: '18:00' }]),
      }),
      Bob: availabilityRecord({
        availability: withDay('friday', [{ startTime: '08:00', endTime: '18:00' }]),
      }),
      Cara: availabilityRecord({
        availability: withDay('friday', [{ startTime: '08:00', endTime: '18:00' }]),
      }),
    };
    const input = { employees, staffingPatterns, availability };

    const result = generateRota(input);
    assertRotaInvariants(result, input);
    assert.equal(result.assignments.length, 2);
    assert.equal(result.schedule[0].assignments.length, 2);
    assert.equal(result.warnings.length, 0);
    // Should not overstaff beyond required headcount
    assert.ok(!result.schedule[0].assignments.includes('Cara'));
  });

  it('applies requirements independently across days, periods, and roles', () => {
    const input = independentDaysPeriods();
    const result = generateRota(input);
    assertRotaInvariants(result, input);

    assert.equal(result.assignments.length, 2);
    assert.equal(result.warnings.length, 0);

    const monday = result.assignments.find((a) => a.day === 'Monday');
    const tuesday = result.assignments.find((a) => a.day === 'Tuesday');

    assert.equal(monday.employeeName, 'Sarah');
    assert.equal(monday.role, 'Barista');
    assert.equal(monday.startTime, '08:00');
    assert.equal(monday.endTime, '12:00');

    assert.equal(tuesday.employeeName, 'Lee');
    assert.equal(tuesday.role, 'Shift Leader');
    assert.equal(tuesday.startTime, '14:00');
    assert.equal(tuesday.endTime, '18:00');
  });
});

describe('validateGeneratedRota', () => {
  it('flags availability and role violations independently of the generator', () => {
    const employees = [employee('Sarah', 'Barista')];
    const availability = {
      Sarah: availabilityRecord({
        availability: withDay('monday', [{ startTime: '12:00', endTime: '18:00' }]),
      }),
    };
    const staffingPatterns = [
      pattern(['Monday'], [period('08:00', '12:00', { Barista: '1' })]),
    ];

    const badRota = {
      schedule: [
        {
          day: 'Monday',
          shift: '08:00-12:00',
          assignments: ['Sarah'],
        },
      ],
      assignments: [
        {
          employeeName: 'Sarah',
          role: 'Barista',
          day: 'Monday',
          startTime: '08:00',
          endTime: '12:00',
        },
      ],
    };

    const validation = validateGeneratedRota(badRota, {
      employees,
      staffingPatterns,
      availability,
    });

    assert.equal(validation.valid, false);
    assert.ok(
      validation.issues.some((issue) => issue.type === 'AVAILABILITY_VIOLATION')
    );
  });

  it('accepts a rota produced by the algorithmic generator when fully filled', () => {
    const employees = [employee('Sarah', 'Barista')];
    const staffingPatterns = [
      pattern(['Monday'], [period('08:00', '12:00', { Barista: '1' })]),
    ];
    const availability = {
      Sarah: availabilityRecord({
        availability: withDay('monday', [{ startTime: '08:00', endTime: '12:00' }]),
      }),
    };
    const input = { employees, staffingPatterns, availability };

    const result = generateRota(input);
    assertRotaInvariants(result, input);
    const validation = validateGeneratedRota(result, input);

    assert.equal(validation.valid, true);
    assert.equal(validation.issues.length, 0);
  });
});
