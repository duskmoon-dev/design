import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseDocument } from 'yaml';
import type { LoadedRepository, SourceDocument } from './types';
import { isRecord } from './util';

function readYAML(root: string, file: string): SourceDocument {
  const text = readFileSync(file, 'utf8');
  const document = parseDocument(text, { uniqueKeys: true });
  if (document.errors.length) throw new Error(relative(root, file) + ': ' + document.errors.map(error => error.message).join('; '));
  let value: unknown;
  try {
    value = document.toJS({ maxAliasCount: 0 });
  } catch (error) {
    throw new Error(relative(root, file) + ': YAML aliases are not permitted: ' + String(error));
  }
  return { path: relative(root, file).split('\\').join('/'), value };
}
function yamlFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory).sort().flatMap(name => {
    const path = join(directory, name);
    const info = lstatSync(path);
    if (info.isSymbolicLink()) throw new Error('Icon source symlinks are not supported: ' + path);
    if (info.isDirectory()) return yamlFiles(path);
    return info.isFile() && /\.ya?ml$/.test(name) ? [path] : [];
  });
}
export function loadRepository(rootDirectory: string): LoadedRepository {
  const root = resolve(rootDirectory);
  const schema = readYAML(root, join(root, 'icons/schema.yaml'));
  const catalog = readYAML(root, join(root, 'icons/catalog.yaml'));
  const definitions: SourceDocument[] = [];
  const brandProfiles: SourceDocument[] = [];
  const files = [...yamlFiles(join(root, 'icons/ui')), ...yamlFiles(join(root, 'icons/brands'))].sort();
  for (const file of files) {
    const document = readYAML(root, file);
    if (isRecord(document.value) && document.value.documentType === 'brand-profile') {
      brandProfiles.push(document);
    } else {
      definitions.push(document);
    }
  }
  const rolesPath = join(root, 'icons/roles.yaml');
  return {
    schema, catalog, definitions, brandProfiles,
    roles: existsSync(rolesPath) ? readYAML(root, rolesPath) : undefined,
    migrations: yamlFiles(join(root, 'icons/migrations')).map(file => readYAML(root, file)),
  };
}
