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

function emptyWeek() {
  return {
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    saturday: [],
    sunday: [],
  };
}

function withDay(dayKey, periods) {
  return { ...emptyWeek(), [dayKey]: periods };
}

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
  const sarah = { name: 'Sarah', role: 'Barista' };
  const availability = {
    Sarah: {
      targetWeeklyHours: '25',
      maxWeeklyHours: '30',
      availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
    },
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

  it('detects overlapping shifts', () => {
    const assignments = [
      {
        employeeName: 'Sarah',
        day: 'Monday',
        startTime: '08:00',
        endTime: '12:00',
      },
    ];
    const overlapping = { day: 'Monday', startTime: '11:00', endTime: '15:00' };
    const adjacent = { day: 'Monday', startTime: '12:00', endTime: '16:00' };

    assert.equal(hasOverlappingShift('Sarah', overlapping, assignments), true);
    assert.equal(hasOverlappingShift('Sarah', adjacent, assignments), false);
  });

  it('prevents exceeding max weekly hours', () => {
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
    const employees = [
      { name: 'Sarah', role: 'Barista' },
      { name: 'Alice', role: 'Barista' },
    ];
    const staffingPatterns = [
      {
        days: ['Monday'],
        timePeriods: [
          {
            startTime: '08:00',
            endTime: '12:00',
            requirements: { Barista: '1' },
          },
          {
            startTime: '12:00',
            endTime: '16:00',
            requirements: { Barista: '1' },
          },
        ],
      },
    ];
    const availability = {
      Sarah: {
        targetWeeklyHours: '25',
        maxWeeklyHours: '30',
        availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
      },
      Alice: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '25',
        availability: withDay('monday', [{ startTime: '12:00', endTime: '18:00' }]),
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });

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
    const employees = [{ name: 'Sam', role: 'Cafe Assistant' }];
    const staffingPatterns = [
      {
        days: ['Monday'],
        timePeriods: [
          {
            startTime: '08:00',
            endTime: '12:00',
            requirements: { Barista: '1' },
          },
        ],
      },
    ];
    const availability = {
      Sam: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });
    assert.equal(result.assignments.length, 0);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].type, 'UNFILLED_REQUIREMENT');
    assert.equal(result.warnings[0].assigned, 0);
    assert.equal(result.warnings[0].required, 1);
  });

  it('does not assign when employee would exceed max weekly hours', () => {
    const employees = [{ name: 'Sarah', role: 'Barista' }];
    const staffingPatterns = [
      {
        days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
        timePeriods: [
          {
            startTime: '08:00',
            endTime: '16:00', // 8h each
            requirements: { Barista: '1' },
          },
        ],
      },
    ];
    const availability = {
      Sarah: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '24',
        availability: {
          ...emptyWeek(),
          monday: [{ startTime: '08:00', endTime: '18:00' }],
          tuesday: [{ startTime: '08:00', endTime: '18:00' }],
          wednesday: [{ startTime: '08:00', endTime: '18:00' }],
          thursday: [{ startTime: '08:00', endTime: '18:00' }],
        },
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });
    // 24 max / 8h shifts → at most 3 assignments
    assert.equal(result.assignments.length, 3);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].type, 'UNFILLED_REQUIREMENT');
  });

  it('prevents overlapping assignments for the same employee', () => {
    const employees = [{ name: 'Sarah', role: 'Barista' }];
    const staffingPatterns = [
      {
        days: ['Monday'],
        timePeriods: [
          {
            startTime: '08:00',
            endTime: '14:00',
            requirements: { Barista: '1' },
          },
          {
            startTime: '12:00',
            endTime: '16:00',
            requirements: { Barista: '1' },
          },
        ],
      },
    ];
    const availability = {
      Sarah: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '40',
        availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });
    assert.equal(result.assignments.length, 1);
    assert.equal(result.warnings.length, 1);
  });

  it('allocates fairly between two eligible employees', () => {
    const employees = [
      { name: 'Alice', role: 'Barista' },
      { name: 'Bob', role: 'Barista' },
    ];
    const staffingPatterns = [
      {
        days: ['Monday', 'Tuesday'],
        timePeriods: [
          {
            startTime: '09:00',
            endTime: '13:00',
            requirements: { Barista: '1' },
          },
        ],
      },
    ];
    const availability = {
      Alice: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: {
          ...emptyWeek(),
          monday: [{ startTime: '08:00', endTime: '18:00' }],
          tuesday: [{ startTime: '08:00', endTime: '18:00' }],
        },
      },
      Bob: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: {
          ...emptyWeek(),
          monday: [{ startTime: '08:00', endTime: '18:00' }],
          tuesday: [{ startTime: '08:00', endTime: '18:00' }],
        },
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });
    const names = result.assignments.map((a) => a.employeeName).sort();
    // Both below target with 0 hours; name tie-break gives Alice Monday,
    // then Bob has fewer hours for Tuesday.
    assert.deepEqual(names, ['Alice', 'Bob']);
    assert.equal(result.warnings.length, 0);
  });

  it('returns warnings for unfilled staffing requirements without failing', () => {
    const employees = [{ name: 'Sarah', role: 'Barista' }];
    const staffingPatterns = [
      {
        days: ['Monday'],
        timePeriods: [
          {
            startTime: '07:00',
            endTime: '11:00',
            requirements: { Barista: '3' },
          },
        ],
      },
    ];
    const availability = {
      Sarah: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: withDay('monday', [{ startTime: '07:00', endTime: '18:00' }]),
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });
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
    const employees = [
      { name: 'Lee', role: 'Shift Leader' },
      { name: 'Sarah', role: 'Barista' },
      { name: 'Tom', role: 'Cafe Assistant' },
    ];
    const staffingPatterns = [
      {
        days: ['Monday'],
        timePeriods: [
          {
            startTime: '09:00',
            endTime: '17:00',
            requirements: {
              'Shift Leader': '1',
              Barista: '1',
              'Cafe Assistant': '1',
            },
          },
        ],
      },
    ];
    const availability = {
      Lee: {
        targetWeeklyHours: '40',
        maxWeeklyHours: '40',
        availability: withDay('monday', [{ startTime: '09:00', endTime: '17:00' }]),
      },
      Sarah: {
        targetWeeklyHours: '40',
        maxWeeklyHours: '40',
        availability: withDay('monday', [{ startTime: '09:00', endTime: '17:00' }]),
      },
      Tom: {
        targetWeeklyHours: '40',
        maxWeeklyHours: '40',
        availability: withDay('monday', [{ startTime: '09:00', endTime: '17:00' }]),
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });
    assert.equal(result.assignments.length, 3);
    assert.equal(result.warnings.length, 0);
    assert.equal(result.validation.valid, true);
    assert.deepEqual(result.schedule[0].assignments.sort(), ['Lee', 'Sarah', 'Tom']);
  });

  it('fills multiple required employees for the same role/time period', () => {
    const employees = [
      { name: 'Alice', role: 'Barista' },
      { name: 'Bob', role: 'Barista' },
      { name: 'Cara', role: 'Barista' },
    ];
    const staffingPatterns = [
      {
        days: ['Friday'],
        timePeriods: [
          {
            startTime: '10:00',
            endTime: '14:00',
            requirements: { Barista: '2' },
          },
        ],
      },
    ];
    const availability = {
      Alice: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: withDay('friday', [{ startTime: '08:00', endTime: '18:00' }]),
      },
      Bob: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: withDay('friday', [{ startTime: '08:00', endTime: '18:00' }]),
      },
      Cara: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: withDay('friday', [{ startTime: '08:00', endTime: '18:00' }]),
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });
    assert.equal(result.assignments.length, 2);
    assert.equal(result.schedule[0].assignments.length, 2);
    assert.equal(result.warnings.length, 0);
    // Should not overstaff beyond required headcount
    assert.ok(!result.schedule[0].assignments.includes('Cara'));
  });
});

describe('validateGeneratedRota', () => {
  it('flags availability and role violations independently of the generator', () => {
    const employees = [{ name: 'Sarah', role: 'Barista' }];
    const availability = {
      Sarah: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: withDay('monday', [{ startTime: '12:00', endTime: '18:00' }]),
      },
    };
    const staffingPatterns = [
      {
        days: ['Monday'],
        timePeriods: [
          {
            startTime: '08:00',
            endTime: '12:00',
            requirements: { Barista: '1' },
          },
        ],
      },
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
    const employees = [{ name: 'Sarah', role: 'Barista' }];
    const staffingPatterns = [
      {
        days: ['Monday'],
        timePeriods: [
          {
            startTime: '08:00',
            endTime: '12:00',
            requirements: { Barista: '1' },
          },
        ],
      },
    ];
    const availability = {
      Sarah: {
        targetWeeklyHours: '20',
        maxWeeklyHours: '30',
        availability: withDay('monday', [{ startTime: '08:00', endTime: '12:00' }]),
      },
    };

    const result = generateRota({ employees, staffingPatterns, availability });
    const validation = validateGeneratedRota(result, {
      employees,
      staffingPatterns,
      availability,
    });

    assert.equal(validation.valid, true);
    assert.equal(validation.issues.length, 0);
  });
});
