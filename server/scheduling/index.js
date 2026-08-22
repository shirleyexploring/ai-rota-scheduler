import { AlgorithmicRotaGenerator } from './algorithmicRotaGenerator.js';

/**
 * Create the active rota generator.
 *
 * Default: AlgorithmicRotaGenerator
 * Optional: set ROTA_GENERATOR=openai to use OpenAIRotaGenerator
 *           (requires OPENAI_API_KEY and the openai package).
 */
export async function createRotaGenerator(options = {}) {
  const mode = (options.mode || process.env.ROTA_GENERATOR || 'algorithmic').toLowerCase();

  if (mode === 'openai') {
    const { OpenAIRotaGenerator } = await import('./openaiRotaGenerator.js');
    return new OpenAIRotaGenerator(options.openai);
  }

  return new AlgorithmicRotaGenerator();
}

export { AlgorithmicRotaGenerator } from './algorithmicRotaGenerator.js';
export { generateRota } from './generateRota.js';
export { validateGeneratedRota } from './validateRota.js';
