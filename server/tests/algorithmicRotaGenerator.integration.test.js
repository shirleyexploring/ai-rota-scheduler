import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRotaGenerator } from '../scheduling/index.js';
import {
  fullyStaffableWorkplace,
  insufficientStaffing,
  restrictedAvailability,
  weeklyHoursConstraint,
} from './fixtures.js';
import { assertRotaInvariants } from './invariants.js';

async function algorithmicGenerator() {
  return createRotaGenerator({ mode: 'algorithmic' });
}

describe('AlgorithmicRotaGenerator integration', () => {
  it('generates a fully staffed rota through the service boundary', async () => {
    const input = fullyStaffableWorkplace();
    const generator = await algorithmicGenerator();
    const result = await generator.generate(input);

    assert.equal(result.generator, 'algorithmic');
    assertRotaInvariants(result, input);
    assert.equal(result.warnings.length, 0);
    assert.equal(result.schedule.length, 1);
    assert.deepEqual(result.schedule[0].assignments.sort(), [
      'Lee',
      'Sarah',
      'Tom',
    ]);
    assert.equal(result.validation.valid, true);
  });

  it('reports shortages when staffing is insufficient', async () => {
    const input = insufficientStaffing();
    const generator = await algorithmicGenerator();
    const result = await generator.generate(input);

    assert.equal(result.generator, 'algorithmic');
    assertRotaInvariants(result, input);
    assert.equal(result.schedule.length, 1);
    assert.equal(result.schedule[0].assignments.length, 1);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].type, 'UNFILLED_REQUIREMENT');
    assert.equal(result.warnings[0].required, 3);
    assert.equal(result.warnings[0].assigned, 1);
  });

  it('respects availability restrictions when building the schedule', async () => {
    const input = restrictedAvailability();
    const generator = await algorithmicGenerator();
    const result = await generator.generate(input);

    assert.equal(result.generator, 'algorithmic');
    assertRotaInvariants(result, input);
    assert.equal(result.warnings.length, 0);

    const morning = result.schedule.find((row) => row.shift === '08:00-12:00');
    const afternoon = result.schedule.find((row) => row.shift === '12:00-16:00');

    assert.deepEqual(morning.assignments, ['Sarah']);
    assert.ok(afternoon.assignments.includes('Alice'));
    assert.ok(!morning.assignments.includes('Alice'));
  });

  it('enforces maximum weekly hours through the service boundary', async () => {
    const input = weeklyHoursConstraint();
    const generator = await algorithmicGenerator();
    const result = await generator.generate(input);

    assert.equal(result.generator, 'algorithmic');
    assertRotaInvariants(result, input);

    const assignedNames = result.schedule.flatMap((row) => row.assignments);
    assert.equal(assignedNames.length, 3);
    assert.equal(result.warnings.length, 1);
    assert.equal(result.warnings[0].type, 'UNFILLED_REQUIREMENT');
    assert.equal(result.warnings[0].required, 1);
    assert.equal(result.warnings[0].assigned, 0);
  });
});
