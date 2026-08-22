import { generateRota } from './generateRota.js';

/**
 * Deterministic local rota generator.
 * Implements the RotaGenerator contract: { generate(input) => Promise<RotaResult> }
 */
export class AlgorithmicRotaGenerator {
  async generate(input) {
    const result = generateRota(input);
    return {
      schedule: result.schedule,
      warnings: result.warnings,
      validation: result.validation,
      generator: 'algorithmic',
    };
  }
}
