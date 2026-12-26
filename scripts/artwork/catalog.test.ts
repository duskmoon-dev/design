import { expect, test, afterEach } from 'bun:test';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse, stringify } from 'yaml';
import sharp from 'sharp';
import { sha256 } from '../icons/util';
import { readArtwork, readStudio, validateBrands } from './catalog';
import { inspectSvg } from './svg';

const root = join(import.meta.dir, '../..');
const owners = new Set(['org:gsmlg-dev']);
const base = 'artwork/banners/gsmlg-dev';
const original = readFileSync(join(root, base, 'banner.svg'), 'utf8');
const metadata = parse(readFileSync(join(root, base, 'banner.yaml'), 'utf8'));
const rows = parse(readFileSync(join(root, 'brands/catalog.yaml'), 'utf8')).brands;
const temporary: string[] = [];
afterEach(() => {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
});

test('one source per selection, organization and shared Web / Flutter identity', () => {
  const { brands, artwork } = readStudio(root);
  const selections = new Map(brands.filter(b => b.selection).map(b => [b.selection, b]));
  expect(brands.filter(b => b.kind === 'organization')).toHaveLength(7);
  expect(selections.size).toBeGreaterThanOrEqual(101);
  expect(brands.filter(b => b.kind === 'component').length).toBeGreaterThanOrEqual(43);
  for (const id of ['W08', 'W09', 'W10']) {
    expect(selections.get(id)?.repositories.toSorted()).toEqual(['duskmoon-dev/duskmoon-flutter', 'duskmoon-dev/duskmoon-web']);
    expect(selections.get(id)?.parents.toSorted()).toEqual(['project:duskmoon-flutter', 'project:duskmoon-web']);
  }
  for (const id of ['D01', 'O01', 'G01', 'O02']) {
    expect(new Set(selections.get(id)?.assets.map(a => a.type))).toEqual(new Set(['mark', 'concept', 'wordmark', 'lockup']));
  }
  const sources = brands.flatMap(b => b.assets.map(a => a.source));
  expect(new Set(sources).size).toBe(sources.length);
  const banner = artwork.find(a => a.id === 'artwork:gsmlg-dev-banner')!;
  expect(banner.owner).toBe('org:gsmlg-dev');
  expect(banner.assets).toHaveLength(1);
  expect(banner.assets[0]).toMatchObject({ width: 2000, height: 400, svg: original });
  expect(sha256(original)).toBe('bd545369da96ed87b2c53a90ed43bcf57357ec960e2ba3d2bcbd59abbd02ae8f');
});

test('organization marks retain their painted area in a circular avatar', async () => {
  const size = 256;
  for (const row of rows.filter((item: {kind: string}) => item.kind === 'organization')) {
    const dir = join(root, row.manifest, '..');
    const { variants } = parse(readFileSync(join(dir, 'mark.yaml'), 'utf8'));
    for (const filename of Object.values(variants) as string[]) {
      const path = join(dir, filename);
      const rgba = await sharp(path).resize(size, size).ensureAlpha().raw().toBuffer();
      let visible = 0, clipped = 0;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (rgba[(y * size + x) * 4 + 3] < 128) continue;
          visible++;
          if (Math.hypot(x + .5 - size / 2, y + .5 - size / 2) > size / 2) clipped++;
        }
      }
      expect(visible, path).toBeGreaterThan(0);
      expect(clipped, path).toBe(0);
    }
  }
});

test('rejects empty lists, duplicate identities, private records and unknown organizations', () => {
  const sample = rows.find((b: any) => b.selection === 'A11');
  expect(() => validateBrands([])).toThrow();
  expect(() => validateBrands([...rows, sample])).toThrow(/duplicate/);
  for (const change of [
    { publication: 'internal' }, { org: 'another-owner' }, { selection: 'W08' },
    { manifest: '../manifest.yaml' }, { repositories: ['gsmlg-app-extra/tools'] },
    { family: 'product:missing' }, { family: sample.id },
  ]) {
    expect(() => validateBrands(rows.map((row: unknown) => row === sample ? { ...sample, ...change } : row))).toThrow();
  }
});

test('parent and family edges cannot form a cycle or point at another repository', () => {
  for (const change of [{ selection: 'W08', parents: ['project:duskmoon-design'] },
                         { selection: 'W02', family: 'component:duskmoon-icons' }]) {
    expect(() => validateBrands(rows.map((row: any) => row.selection === change.selection ? { ...row, ...change } : row))).toThrow();
  }
});

function fixture() {
  const path = mkdtempSync(join(tmpdir(), 'duskmoon-art-'));
  temporary.push(path);
  const dir = join(path, base);
  mkdirSync(dir, { recursive: true });
  return { dir, read: () => readArtwork(path, owners) };
}

test('only owned sibling originals with explicit publication permissions can enter the gallery', () => {
  const { dir, read } = fixture();
  expect(read).toThrow(/Empty/);
  const put = (data: object) => writeFileSync(join(dir, 'banner.yaml'), stringify({ ...metadata, ...data }));
  put({});
  expect(read).toThrow(/missing/);
  writeFileSync(join(dir, 'banner.svg'), original);
  expect(read()[0].download).toBe(true);
  put({ publication: { ...metadata.publication, download: false } });
  expect(read()[0].download).toBe(false);
  for (const delta of [
    { owner: 'org:missing' }, { label: 'Another' }, { publication: {} },
    { publication: { ...metadata.publication, display: false } },
    { publication: { ...metadata.publication, repository: false } },
    { variants: { original: '../banner.svg' } }, { variants: { original: '/tmp/x.svg' } },
  ]) {
    put(delta);
    expect(read).toThrow();
  }
  put({});
  copyFileSync(join(dir, 'banner.yaml'), join(dir, 'other.yaml'));
  expect(read).toThrow(/duplicate/);
  put({ id: 'artwork:another' });
  expect(read).toThrow(/reused/);
  rmSync(join(dir, 'other.yaml'));
  symlinkSync(join(dir, 'banner.svg'), join(dir, 'extra.svg'));
  expect(read).toThrow(/symlink/);
});

for (const [name, bad] of Object.entries({
  script: '<script/>', event: '<g onload="alert(1)"/>', embedded: '<foreignObject/>',
  external: '<image href="https://example.org/"/>', paint: '<path fill="url(#a)" d="M0 0H10"/>',
  stylesheet: '<style/>', duplicate: '<g id="hourglass"/>', text: '<g>text</g>',
  malformed: '<path d="M2 3 Q4"/>', nested: '<svg/>', processing: '<?xml-stylesheet href="x"?>',
})) {
  test('rejects SVG ' + name, () => {
    expect(() => inspectSvg(original.replace('</svg>', bad + '</svg>'), name)).toThrow();
  });
}

test('rejects DTD, entity definitions, incorrect viewBox and broken accessible name', () => {
  for (const invalid of [
    '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///missing">]>' + original,
    original.replace('0 0 2000 400', '0 0 400 2000'),
    original.replace('aria-labelledby="banner-title"', 'aria-labelledby="other"'),
  ]) expect(() => inspectSvg(invalid, 'bad')).toThrow();
});

