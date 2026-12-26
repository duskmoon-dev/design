import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { parse } from 'yaml';
import { readSources } from '../icons/build';
import { requireRecord, requireString } from '../icons/util';
import { inspectSvg } from './svg';

type Asset = {
  type: string; variant: string; source: string; svg: string; width: number; height: number;
};
type Brand = {
  id: string; kind: string; label: string; org: string; repositories: string[];
  parents: string[]; family?: string; selection?: string; manifest: string;
  decision: string; publication: string;
};
const organizations = new Set(['gsmlg-dev', 'gsmlg-app', 'gsmlg-opt', 'gsmlg-ci', 'gsmlg-games', 'Gao-OS', 'duskmoon-dev']);
const slug = '[a-z][a-z0-9]*(?:-[a-z0-9]+)*';

function yaml(root: string, file: string) {
  const data = parse(readFileSync(join(root, file), 'utf8'), { uniqueKeys: true, maxAliasCount: 0 });
  requireRecord(data, file);
  return data;
}

function unique(list: unknown, field: string): asserts list is string[] {
  if (!Array.isArray(list) || list.some(s => typeof s !== 'string' || !s) || list.length !== new Set(list).size) {
    throw new Error(field + ': expected distinct names');
  }
}

export function validateBrands(data: unknown): asserts data is Brand[] {
  if (!Array.isArray(data) || !data.length) throw new Error('Empty brand directory');
  const ids = new Map<string, Brand>();
  const selections = new Set<string>();
  const profiles = new Set<string>();
  for (const row of data) {
    requireRecord(row, 'brand');
    const { id, org, kind, label, repositories, parents, manifest, selection, family } = row;
    requireString(id, 'brand.id');
    requireString(label, id);
    requireString(org, id);
    requireString(kind, id);
    requireString(manifest, id);
    unique(repositories, id);
    unique(parents, id);
    if (!organizations.has(org) || row.publication !== 'public') throw new Error(id + ': not approved for publication');
    if (ids.has(id) || profiles.has(manifest)) throw new Error(id + ': duplicate identity or manifest');
    if (!new RegExp('^icons/brands/' + slug + '/manifest\\.yaml$').test(manifest)) throw new Error(id + ': invalid manifest');
    if (!['new', 'reuse', 'refine'].includes(String(row.decision))) throw new Error(id + ': missing design decision');
    if (family !== undefined) requireString(family, id);
    if (kind === 'organization') {
      if (id !== 'org:' + org.toLowerCase() || repositories.length || parents.length || selection !== undefined) {
        throw new Error(id + ': invalid organization');
      }
    } else {
      if (!['product', 'project', 'component'].includes(kind) || !new RegExp('^' + kind + ':' + slug + '$').test(id)) {
        throw new Error(id + ': invalid kind or id');
      }
      requireString(selection, id);
      if (!/^[A-Z]\d{2}$/.test(selection) || selections.has(selection)) throw new Error(id + ': invalid or duplicate selection');
      selections.add(selection);
      if (!repositories.length || repositories.some(repo => !repo.startsWith(org + '/') || !/^[\w-]+\/[\w-][\w.-]*$/.test(repo))) {
        throw new Error(id + ': unexpected repository owner or name');
      }
      if ((kind === 'component') !== Boolean(parents.length)) throw new Error(id + ': invalid parents');
    }
    ids.set(id, row as Brand);
    profiles.add(manifest);
  }
  const visiting = new Set<string>(), visited = new Set<string>();
  function visit(id: string) {
    if (visited.has(id)) return;
    if (visiting.has(id)) throw new Error(id + ': circular brand reference');
    const row = ids.get(id);
    if (!row) throw new Error(id + ': unresolved brand reference');
    visiting.add(id);
    if (row.kind !== 'organization') visit('org:' + row.org.toLowerCase());
    if (row.family) visit(row.family);
    for (const parent of row.parents) visit(parent);
    if (row.parents.length) {
      const sources = new Set(row.parents.flatMap(parent => ids.get(parent)!.repositories));
      if (row.repositories.some(repo => !sources.has(repo)) || sources.size !== row.repositories.length) {
        throw new Error(id + ': parent repositories do not match');
      }
    }
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of ids.keys()) visit(id);
}

function originals(root: string, path: string): string[] {
  const stat = lstatSync(join(root, path));
  if (stat.isSymbolicLink()) throw new Error(path + ': artwork symlink');
  if (stat.isDirectory()) return readdirSync(join(root, path)).sort().flatMap(file => originals(root, path + '/' + file));
  if (!stat.isFile() || !/^artwork\/banners\/[a-z0-9-]+\/[a-z][a-z0-9.-]*\.(svg|yaml)$/.test(path)) {
    throw new Error(path + ': unexpected artwork file');
  }
  return [path];
}

export function readArtwork(root: string, owners: Set<string>) {
  const files = originals(root, 'artwork');
  const available = new Set(files.filter(f => f.endsWith('.svg')));
  const ids = new Set<string>();
  const entries = files.filter(f => f.endsWith('.yaml')).map(file => {
    const { id, owner, category, label, brief, status, publication, variants, schemaVersion, source, presentation } = yaml(root, file);
    requireString(id, file);
    requireString(owner, file);
    requireString(label, file);
    requireString(brief, file);
    requireString(source, file);
    requireRecord(publication, file);
    requireRecord(variants, file);
    if (schemaVersion !== 1 || category !== 'banner' || status !== 'original' || presentation !== 'contain'
        || !new RegExp('^artwork:' + slug + '$').test(id) || ids.has(id)) throw new Error(file + ': invalid or duplicate artwork');
    ids.add(id);
    if (!owners.has(owner)) throw new Error(file + ': missing brand');
    if (publication.repository !== true || publication.display !== true || typeof publication.download !== 'boolean') {
      throw new Error(file + ': publication not approved');
    }
    const name = variants.original;
    if (Object.keys(variants).length !== 1 || typeof name !== 'string' || !/^[a-z][a-z0-9.-]*\.svg$/.test(name)) {
      throw new Error(file + ': expected one sibling original SVG');
    }
    const path = posix.join(posix.dirname(file), name);
    if (!available.delete(path)) throw new Error(file + ': missing or reused original');
    const svg = readFileSync(join(root, path), 'utf8');
    const { width, height, title } = inspectSvg(svg, path);
    if (title !== label) throw new Error(file + ': title differs from accessible label');
    const assets: Asset[] = [{ type: category, variant: 'original', source: path, svg, width, height }];
    return { id, owner, category, label, brief, status, source, download: publication.download, assets };
  });
  if (!entries.length || available.size) throw new Error('Empty artwork directory or unreferenced SVG');
  return entries;
}

export function readStudio(root: string) {
  const { schemaVersion, brands: rows } = yaml(root, 'brands/catalog.yaml');
  if (schemaVersion !== 1) throw new Error('Unsupported brand catalog');
  validateBrands(rows);
  const { catalog, paths } = readSources(root);
  const icons = new Map(catalog.icons.map(icon => [icon.id, icon]));
  const brands = rows.map(({ id, kind, label, org, repositories, parents, family, selection, manifest, decision }) => {
    const profile = yaml(root, manifest);
    const dir = posix.dirname(manifest);
    const product = posix.basename(dir);
    const { assets: refs, status } = profile;
    requireRecord(refs, manifest);
    if (profile.product !== product || profile.documentType !== 'brand-profile' || status !== 'draft-not-adopted'
        || refs.mark !== 'brand:' + product) throw new Error(manifest + ': invalid identity profile');
    const assets: Asset[] = [];
    for (const [type, key] of Object.entries(refs)) {
      requireString(key, manifest);
      const icon = icons.get(key);
      if (!['mark', 'lockup', 'wordmark'].includes(type) || !icon || !icon.variants.mark
          || (type === 'mark' && (!icon.variants.mono || !icon.variants.reversed || !icon.variants.small))) {
        throw new Error(manifest + ': missing brand asset ' + key);
      }
      const [, , width, height] = icon.viewBox;
      for (const [variant, value] of Object.entries(icon.variants)) {
        const source = paths[key][variant];
        if (posix.dirname(source) !== dir) throw new Error(manifest + ': foreign asset ' + key);
        assets.push({ type: variant === 'alternative' ? 'concept' : type, variant, source, width, height, svg: value.svg });
      }
    }
    const { provenance } = yaml(root, dir + '/mark.yaml');
    requireRecord(provenance, id);
    requireString(provenance.brief, id);
    return { id, kind, label, org, repositories, parents, family, selection, status, decision, brief: provenance.brief, assets };
  });
  return { brands, artwork: readArtwork(root, new Set(brands.map(b => b.id))) };
}

