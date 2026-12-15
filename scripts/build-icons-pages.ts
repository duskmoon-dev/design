import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

/** Build a self-contained atlas. Opening it does not fetch registry data. */
export function buildIconPages(root = join(import.meta.dir, '..')): void {
  const registry = JSON.parse(readFileSync(join(root, 'generated/icons/json/registry.json'), 'utf8'));
  const themes = Object.fromEntries(['sunshine', 'moonlight', 'forest', 'ocean'].map(name =>
    [name, JSON.parse(readFileSync(join(root, `generated/${name}.json`), 'utf8'))]));
  const brands = readdirSync(join(root, 'icons/brands')).sort().map(name =>
    parse(readFileSync(join(root, 'icons/brands', name, 'manifest.yaml'), 'utf8')));
  const data = JSON.stringify({ registry, themes, brands }).replace(/</g, '\\u003c');
  const template = readFileSync(join(root, 'docs/icons/index.html'), 'utf8');
  if (!template.includes('__ICON_ATLAS_DATA__')) throw new Error('Icon atlas template is missing its data marker');
  const out = join(root, '_site/icons');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'index.html'), template.replace('__ICON_ATLAS_DATA__', data));
  copyFileSync(join(root, 'generated/icons/manifest.json'), join(out, 'manifest.json'));
  console.log(`Built icon atlas: ${Object.keys(registry.icons).length} definitions, ${brands.length} brand drafts`);
}

if (import.meta.main) buildIconPages();
