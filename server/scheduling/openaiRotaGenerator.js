import OpenAI from 'openai';

/**
 * OpenAI-backed rota generator (isolated for future re-enablement).
 * Not used by default. Implements the same generate(input) contract.
 *
 * Expected return shape (aligned with algorithmic generator):
 * { schedule, warnings?, generator: 'openai' }
 */
export class OpenAIRotaGenerator {
  constructor({ apiKey = process.env.OPENAI_API_KEY, model = 'gpt-3.5-turbo' } = {}) {
    this.model = model;
    this.client = new OpenAI({ apiKey });
  }

  async generate(input) {
    const { employees, staffingPatterns, availability } = input;
    const prompt = buildPrompt(employees, staffingPatterns, availability);

    const chat = await this.client.chat.completions.create({
      model: this.model,
      messages: [{ role: 'user', content: prompt }],
      functions: [FUNCTION_SPEC],
      function_call: { name: 'generate_rota' },
    });

    const args = JSON.parse(chat.choices[0].message.function_call.arguments);
    return {
      schedule: args.schedule || [],
      warnings: args.warnings || [],
      generator: 'openai',
    };
  }
}

const FUNCTION_SPEC = {
  name: 'generate_rota',
  description: 'Generate a weekly rota respecting availability, hours, and roles',
  parameters: {
    type: 'object',
    properties: {
      schedule: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            day: { type: 'string' },
            shift: { type: 'string' },
            assignments: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['day', 'shift', 'assignments'],
        },
      },
    },
    required: ['schedule'],
  },
};

function buildPrompt(employees, staffingPatterns, availability) {
  const promptParts = [
    'You are a rota generator for a workplace. Generate a weekly work schedule that satisfies all the following constraints:',
    '',
    '=== EMPLOYEES ===',
  ];

  employees.forEach((emp) => {
    promptParts.push(`- ${emp.name} (${emp.role})`);
  });

  promptParts.push('', '=== STAFFING REQUIREMENTS ===');

  staffingPatterns.forEach((pattern, idx) => {
    const daysStr = pattern.days.join(', ');
    promptParts.push(`Pattern ${idx + 1}: ${daysStr}`);

    pattern.timePeriods.forEach((period) => {
      const reqParts = Object.entries(period.requirements)
        .filter(([, count]) => count && parseInt(count, 10) > 0)
        .map(
          ([role, count]) =>
            `${count} ${role}${parseInt(count, 10) > 1 ? 's' : ''}`
        )
        .join(', ');

      if (reqParts) {
        promptParts.push(`  ${period.startTime} - ${period.endTime}: Requires ${reqParts}`);
      }
    });
    promptParts.push('');
  });

  promptParts.push('=== STAFF AVAILABILITY ===');

  employees.forEach((emp) => {
    const empAvail = availability[emp.name];
    if (!empAvail) return;

    promptParts.push(`${emp.name}:`);

    if (empAvail.targetWeeklyHours) {
      promptParts.push(`  Target weekly hours: ${empAvail.targetWeeklyHours}`);
    }
    if (empAvail.maxWeeklyHours) {
      promptParts.push(`  Maximum weekly hours: ${empAvail.maxWeeklyHours}`);
    }

    const days = [
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
      'sunday',
    ];
    const dayNames = [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ];

    days.forEach((dayKey, idx) => {
      const periods = empAvail.availability?.[dayKey] || [];
      if (periods.length > 0) {
        const periodsStr = periods
          .map((p) => `${p.startTime} - ${p.endTime}`)
          .join(', ');
        promptParts.push(`  ${dayNames[idx]}: Available ${periodsStr}`);
      } else {
        promptParts.push(`  ${dayNames[idx]}: Unavailable`);
      }
    });

    promptParts.push('');
  });

  promptParts.push('=== INSTRUCTIONS ===');
  promptParts.push('Generate a schedule that:');
  promptParts.push('1. Assigns staff to shifts only during their available time periods');
  promptParts.push('2. Meets the required number of staff for each role during each time period');
  promptParts.push("3. Respects each employee's weekly hour constraints");
  promptParts.push('4. Assigns employees only to roles they are qualified for');
  promptParts.push('5. Distributes work fairly across the team');
  promptParts.push('');
  promptParts.push('Return the schedule using the generate_rota function.');

  return promptParts.join('\n');
}
