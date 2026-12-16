import { loadRepository } from './load';
import { validateRepository } from './validate';
import { normalizeRepository } from './normalize';
import type { GeneratedIcon } from './types';

/** Read original SVG documents and the metadata that describes them. No writes. */
export function readSources(root: string) {
  const loaded = loadRepository(root);
  const bundle = normalizeRepository(validateRepository(loaded));
  const icons: GeneratedIcon[] = bundle.icons.map(({ source, provenance, variants, ...metadata }) => {
    const originals = loaded.artwork.get(source)!;
    return {
      ...metadata,
      variants: Object.fromEntries(Object.entries(variants).map(([name, geometry]) =>
        [name, { ...geometry, svg: originals[name].svg }])),
    };
  });
  return {
    catalog: { ...bundle, icons },
    paths: Object.fromEntries(bundle.icons.map(({ id, source }) => [
      id, Object.fromEntries(Object.entries(loaded.artwork.get(source)!).map(([name, entry]) => [name, entry.source])),
    ])),
    brands: loaded.brandProfiles.map(profile => profile.value),
  };
}

/** Platform-independent input for the package generators in Web and Flutter. */
export function readCatalog(root: string) {
  return readSources(root).catalog;
}
