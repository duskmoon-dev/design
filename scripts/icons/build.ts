import { loadRepository } from './load';
import { validateRepository } from './validate';
import { normalizeRepository } from './normalize';
import { buildOutputs } from './emit';

export function buildRepository(root: string) {
  const loaded = loadRepository(root);
  const validated = validateRepository(loaded);
  const bundle = normalizeRepository(validated);
  const files = buildOutputs(bundle);
  return {bundle,files};
}
