import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { parseDocument } from 'yaml';
import type { LoadedRepository, SourceDocument } from './types';
import { parseArtwork } from './svg';
import { isRecord, requireRecord } from './util';

function readYAML(root: string, path: string): SourceDocument {
  const document = parseDocument(readFileSync(join(root, path), 'utf8'), { uniqueKeys: true });
  if (document.errors.length) throw new Error(path + ': ' + document.errors.map(error => error.message).join('; '));
  try {
    return { path, value: document.toJS({ maxAliasCount: 0 }) };
  } catch (error) {
    throw new Error(path + ': YAML aliases are not permitted: ' + String(error));
  }
}

function sourceFiles(root: string, path = 'icons'): string[] {
  const info = lstatSync(join(root, path));
  if (info.isSymbolicLink()) throw new Error('Icon source symlinks are not supported: ' + path);
  if (info.isDirectory()) {
    return readdirSync(join(root, path)).sort().flatMap(name => sourceFiles(root, path + '/' + name));
  }
  return info.isFile() ? [path] : [];
}

export function loadRepository(rootDirectory: string): LoadedRepository {
  const root = resolve(rootDirectory);
  const files = sourceFiles(root);
  const yaml = files.filter(path => /\.ya?ml$/.test(path));
  const unused = new Set(files.filter(path => /\.svg$/i.test(path)));
  const artwork = new Map<string, Record<string, { source: string; svg: string }>>();
  const definitions: SourceDocument[] = [];
  const brandProfiles: SourceDocument[] = [];
  for (const path of yaml.filter(path => /^icons\/(ui|brands)\//.test(path))) {
    const document = readYAML(root, path);
    const data = document.value;
    if (isRecord(data) && data.documentType === 'brand-profile') {
      brandProfiles.push(document);
      continue;
    }
    requireRecord(data, path);
    requireRecord(data.variants, path + '.variants');
    if ('viewBox' in data) throw new Error(path + ': viewBox belongs in the SVG artwork');
    const originals: Record<string, { source: string; svg: string }> = Object.create(null);
    let viewBox: number[] | undefined;
    const variants = Object.fromEntries(Object.entries(data.variants).map(([name, file]) => {
      if (typeof file !== 'string' || !/^[a-z][a-z0-9.-]*\.svg$/.test(file)) {
        throw new Error(path + ': each variant must name a sibling SVG file');
      }
      const source = posix.join(posix.dirname(path), file);
      if (!unused.delete(source)) throw new Error(path + ': missing or reused artwork ' + source);
      const svg = readFileSync(join(root, source), 'utf8');
      const parsed = parseArtwork(svg, source);
      viewBox ??= parsed.viewBox;
      if (JSON.stringify(viewBox) !== JSON.stringify(parsed.viewBox)) {
        throw new Error(source + ': variant viewBox mismatch');
      }
      originals[name] = { source, svg };
      return [name, parsed.variant];
    }));
    artwork.set(path, originals);
    definitions.push({ path, value: { ...data, viewBox, variants } });
  }
  if (unused.size) throw new Error('Unreferenced SVG artwork: ' + [...unused].join(', '));
  return {
    schema: readYAML(root, 'icons/schema.yaml'),
    catalog: readYAML(root, 'icons/catalog.yaml'),
    definitions, brandProfiles, artwork,
    roles: yaml.includes('icons/roles.yaml') ? readYAML(root, 'icons/roles.yaml') : undefined,
    migrations: yaml.filter(path => path.startsWith('icons/migrations/')).map(file => readYAML(root, file)),
  };
}
