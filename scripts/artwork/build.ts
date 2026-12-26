import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readStudio } from './catalog';

export function buildStudio(root: string) {
  const studio = readStudio(root);
  const themes = Object.fromEntries(['sunshine', 'moonlight', 'forest', 'ocean'].map(name =>
    [name, JSON.parse(readFileSync(join(root, 'generated', name + '.json'), 'utf8'))]));
  const commit = process.env.DESIGN_REVISION ?? process.env.GITHUB_SHA ?? '';
  const revision = /^[a-f0-9]{40}$/.test(commit) ? commit : 'main';
  const template = readFileSync(join(root, 'docs/brands/index.html'), 'utf8');
  if (!template.includes('__STUDIO_DATA__')) throw new Error('Missing gallery template marker');
  for (const page of ['brands', 'artwork']) {
    const data = JSON.stringify({ page, revision, themes, ...studio }).replaceAll('<', '\\u003c');
    const out = join(root, '_site', page);
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'index.html'), template.replace('__STUDIO_DATA__', () => data));
  }
  console.log('Built Brands and Artwork galleries');
}

if (import.meta.main) {
  const { brands, artwork } = readStudio(join(import.meta.dir, '../..'));
  console.log('Validated ' + brands.length + ' identities and ' + artwork.length + ' artwork originals.');
}

