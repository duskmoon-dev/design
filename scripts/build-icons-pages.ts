import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { readSources } from './icons/build';

/** Keep the gallery usable offline, with the exact original SVG on download. */
export function buildIconPages(root = join(import.meta.dir, '..')): void {
  const { catalog, paths, brands } = readSources(root);
  const icons = Object.fromEntries(catalog.icons.map(icon => [icon.id, {
    ...icon,
    variants: Object.fromEntries(Object.entries(icon.variants).map(([name, variant]) =>
      [name, { ...variant, source: paths[icon.id][name] }])),
  }]));
  const registry = { ...catalog, icons };
  const themes = Object.fromEntries(['sunshine', 'moonlight', 'forest', 'ocean'].map(name =>
    [name, JSON.parse(readFileSync(join(root, 'generated', name + '.json'), 'utf8'))]));
  const commit = process.env.DESIGN_REVISION ?? process.env.GITHUB_SHA ?? '';
  const revision = /^[a-f0-9]{40}$/.test(commit) ? commit : 'main';
  const data = JSON.stringify({ registry, themes, brands, revision }).replace(/</g, '\\u003c');
  const template = readFileSync(join(root, 'docs/icons/index.html'), 'utf8');
  if (!template.includes('__ICON_ATLAS_DATA__')) throw new Error('Icon atlas template is missing its data marker');
  const out = join(root, '_site/icons');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'index.html'), template.replace('__ICON_ATLAS_DATA__', () => data));
  console.log(`Built icon atlas: ${catalog.icons.length} definitions, ${brands.length} brand drafts`);
}

if (import.meta.main) buildIconPages();
