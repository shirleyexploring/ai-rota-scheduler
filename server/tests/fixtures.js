/** Small builders matching the project's existing rota input shapes. */

export function emptyWeek() {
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

export function withDay(dayKey, periods) {
  return { ...emptyWeek(), [dayKey]: periods };
}

export function withDays(dayPeriods) {
  return { ...emptyWeek(), ...dayPeriods };
}

export function employee(name, role) {
  return { name, role };
}

export function availabilityRecord({
  targetWeeklyHours = '20',
  maxWeeklyHours = '30',
  availability = emptyWeek(),
} = {}) {
  return {
    targetWeeklyHours: String(targetWeeklyHours),
    maxWeeklyHours: String(maxWeeklyHours),
    availability,
  };
}

export function period(startTime, endTime, requirements) {
  return { startTime, endTime, requirements };
}

export function pattern(days, timePeriods) {
  return { days, timePeriods };
}

/** Canonical scenario: one day, three roles, fully coverable. */
export function fullyStaffableWorkplace() {
  const employees = [
    employee('Lee', 'Shift Leader'),
    employee('Sarah', 'Barista'),
    employee('Tom', 'Cafe Assistant'),
  ];
  const staffingPatterns = [
    pattern(
      ['Monday'],
      [
        period('09:00', '17:00', {
          'Shift Leader': '1',
          Barista: '1',
          'Cafe Assistant': '1',
        }),
      ]
    ),
  ];
  const availability = {
    Lee: availabilityRecord({
      targetWeeklyHours: '40',
      maxWeeklyHours: '40',
      availability: withDay('monday', [{ startTime: '09:00', endTime: '17:00' }]),
    }),
    Sarah: availabilityRecord({
      targetWeeklyHours: '40',
      maxWeeklyHours: '40',
      availability: withDay('monday', [{ startTime: '09:00', endTime: '17:00' }]),
    }),
    Tom: availabilityRecord({
      targetWeeklyHours: '40',
      maxWeeklyHours: '40',
      availability: withDay('monday', [{ startTime: '09:00', endTime: '17:00' }]),
    }),
  };
  return { employees, staffingPatterns, availability };
}

/** Canonical scenario: require more Baristas than exist. */
export function insufficientStaffing() {
  const employees = [employee('Sarah', 'Barista')];
  const staffingPatterns = [
    pattern(['Monday'], [period('07:00', '11:00', { Barista: '3' })]),
  ];
  const availability = {
    Sarah: availabilityRecord({
      availability: withDay('monday', [{ startTime: '07:00', endTime: '18:00' }]),
    }),
  };
  return { employees, staffingPatterns, availability };
}

/** Canonical scenario: morning-only vs afternoon-only availability. */
export function restrictedAvailability() {
  const employees = [
    employee('Sarah', 'Barista'),
    employee('Alice', 'Barista'),
  ];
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
      targetWeeklyHours: '25',
      maxWeeklyHours: '30',
      availability: withDay('monday', [{ startTime: '08:00', endTime: '18:00' }]),
    }),
    Alice: availabilityRecord({
      targetWeeklyHours: '20',
      maxWeeklyHours: '25',
      availability: withDay('monday', [{ startTime: '12:00', endTime: '18:00' }]),
    }),
  };
  return { employees, staffingPatterns, availability };
}

/**
 * Canonical scenario: max weekly hours constrain how many shifts can be filled.
 * Four 8h Monday–Thursday slots, max 24h → at most three assignments.
 */
export function weeklyHoursConstraint() {
  const employees = [employee('Sarah', 'Barista')];
  const staffingPatterns = [
    pattern(
      ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      [period('08:00', '16:00', { Barista: '1' })]
    ),
  ];
  const availability = {
    Sarah: availabilityRecord({
      targetWeeklyHours: '20',
      maxWeeklyHours: '24',
      availability: withDays({
        monday: [{ startTime: '08:00', endTime: '18:00' }],
        tuesday: [{ startTime: '08:00', endTime: '18:00' }],
        wednesday: [{ startTime: '08:00', endTime: '18:00' }],
        thursday: [{ startTime: '08:00', endTime: '18:00' }],
      }),
    }),
  };
  return { employees, staffingPatterns, availability };
}

/**
 * Independent requirements across days, periods, and roles.
 * Monday morning Barista + Tuesday afternoon Shift Leader.
 */
export function independentDaysPeriods() {
  const employees = [
    employee('Sarah', 'Barista'),
    employee('Lee', 'Shift Leader'),
  ];
  const staffingPatterns = [
    pattern(['Monday'], [period('08:00', '12:00', { Barista: '1' })]),
    pattern(['Tuesday'], [period('14:00', '18:00', { 'Shift Leader': '1' })]),
  ];
  const availability = {
    Sarah: availabilityRecord({
      availability: withDays({
        monday: [{ startTime: '08:00', endTime: '12:00' }],
        tuesday: [{ startTime: '08:00', endTime: '18:00' }],
      }),
    }),
    Lee: availabilityRecord({
      availability: withDays({
        monday: [{ startTime: '08:00', endTime: '18:00' }],
        tuesday: [{ startTime: '14:00', endTime: '18:00' }],
      }),
    }),
  };
  return { employees, staffingPatterns, availability };
}
