import { afterEach, expect, test } from 'bun:test';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { stringify } from 'yaml';
import { exportBrandAssets } from '../export-brand-assets';

const temporary: string[] = [];
afterEach(() => {
  for (const root of temporary.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture(viewBox = [0, 0, 64, 64], markOnly = false) {
  const root = mkdtempSync(join(tmpdir(), 'duskmoon-export-'));
  temporary.push(root);
  const dir = join(root, 'icons/brands/sample');
  const out = join(root, '_site/icons/brands');
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(import.meta.dir, '../../icons/schema.yaml'), join(root, 'icons/schema.yaml'));
  writeFileSync(join(root, 'icons/catalog.yaml'), stringify({
    catalogVersion: 'test', icons: [],
    uiArtworkLicense: { spdx: 'CC-BY-NC-ND-4.0', url: 'https://creativecommons.org/licenses/by-nc-nd/4.0/', credit: 'test', source: 'test' },
  }));

  const [x, y, width, height] = viewBox;
  const variants: Record<string, string> = {};
  for (const [name, fill] of Object.entries({ mark: '#ff0000', small: '#00ff00', mono: '#000000', reversed: '#ffffff' })) {
    if (markOnly && name !== 'mark') continue;
    variants[name] = name + '.svg';
    writeFileSync(join(dir, variants[name]), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.join(' ')}" fill="${fill}" stroke="none"><rect x="${x}" y="${y}" width="${width}" height="${height}"/></svg>`);
  }
  writeFileSync(join(dir, 'mark.yaml'), stringify({
    schemaVersion: 1, id: 'brand:sample', labels: { en: 'Sample', 'zh-CN': '样例' }, category: 'brand',
    status: 'draft', phase: 'brand', rtl: 'none', variants,
    provenance: { author: 'Test', method: 'Geometry', brief: 'Solid rectangle for testing viewBox alignment' },
  }));
  const file = (path: string) => join(out, 'sample', path);
  const read = (path: string) => readFileSync(file(path), 'utf8');
  const build = async (profiles: Record<string, unknown>) => {
    writeFileSync(join(dir, 'manifest.yaml'), stringify({
      documentType: 'brand-profile', product: 'sample', label: 'Sample', profileVersion: '0.1.0-draft',
      assets: { mark: 'brand:sample' }, profiles, background: '#000000',
    }));
    await exportBrandAssets(root);
    return Object.keys(JSON.parse(readFileSync(join(out, 'export-manifest.json'), 'utf8')).files);
  };
  return { build, read, file };
}

test('source and avatar need no reversed variant or unrelated platform exports', async () => {
  const { build, file } = fixture(undefined, true);
  const originals = ['sample/README.md', 'sample/svg/sample.mark.svg'];
  expect(await build({})).toEqual(originals);
  const files = await build({ avatar: { sizes: [20, 400] } });
  expect(files.sort()).toEqual([...originals, 'sample/avatar/icon-20.png', 'sample/avatar/icon-400.png'].sort());
  expect((await sharp(file('avatar/icon-400.png')).metadata()).width).toBe(400);
  writeFileSync(file('unmanaged.txt'), 'keep');
  expect(await build({ source: {} })).toEqual(originals);
  expect(existsSync(file('avatar/icon-20.png'))).toBe(false);
  expect(existsSync(file('unmanaged.txt'))).toBe(true);
});

test('extension and desktop use optical small, primary and tray variants at requested sizes', async () => {
  const { build, file } = fixture();
  const files = await build({ extension: { sizes: [16, 128] }, desktop: { sizes: [24], trayVariant: 'mono' } });
  const colour = async (path: string) => [...(await sharp(file(path)).raw().toBuffer()).subarray(0, 3)];
  expect(await colour('extension/icon-16.png')).toEqual([0, 255, 0]);
  expect(await colour('extension/icon-128.png')).toEqual([255, 0, 0]);
  expect(await colour('desktop/tray-24.png')).toEqual([0, 0, 0]);
  expect(files).not.toContain('sample/desktop/icon-16.png');
  await expect(build({ avatar: { sizes: [-1] } })).rejects.toThrow('size');
});

test('offset rectangular viewBox stays centred across Web and Android without losing root paint', async () => {
  const { build, file, read } = fixture([-8, 4, 64, 32]);
  const files = await build({
    web: { faviconSizes: [24], manifestSizes: [100], maskableSafeRadius: 0.4 },
    android: { canvasDp: 108, safeDiameterDp: 54, layers: ['background', 'foreground'] },
  });
  expect(JSON.parse(read('web/manifest-icons.json')).icons.map((icon: { src: string }) => icon.src))
    .toEqual(['icon-100.png', 'maskable-100.png']);
  expect(files).not.toContain('sample/web/favicon-16.png');
  expect(files).not.toContain('sample/android/drawable/ic_launcher_monochrome.xml');
  const pixels = await sharp(file('web/maskable-100.png')).removeAlpha().raw().toBuffer();
  const white = (x: number, y: number) => pixels[(y * 100 + x) * 3] === 255;
  expect(white(22, 36) && white(77, 63)).toBe(true);
  expect(white(21, 36) || white(77, 64)).toBe(false);
  expect(read('android/drawable/ic_launcher_foreground.xml')).toContain('android:scaleX="8" android:scaleY="8" android:translateX="320" android:translateY="352"');
});

test('1024-unit masters preserve legacy Web, Android and Apple review paths', async () => {
  const { build, file, read } = fixture([0, 0, 1024, 1024]);
  await build({
    web: { faviconSizes: [16, 32, 48], manifestSizes: [192, 512], maskableSafeRadius: 0.4 },
    apple: { canvas: [1024, 1024], layers: ['background', 'foreground'] },
    watchos: { canvas: [1088, 1088] }, android: { canvasDp: 108, safeDiameterDp: 66 },
  });
  expect(read('web/maskable.svg')).toContain('scale(0.56)');
  expect(read('android/mipmap-anydpi-v33/ic_launcher.xml')).toContain('@drawable/ic_launcher_monochrome');
  expect(read('android/drawable/ic_launcher_foreground.xml')).toContain(`android:scaleX="${66 / 108}"`);
  expect(read('apple/foreground.svg')).toBe(read('svg/sample.reversed.svg'));
  expect(JSON.parse(read('apple/layers.json')).canvas).toEqual([1024, 1024]);
  expect((await sharp(file('apple/preview-1024.png')).metadata()).width).toBe(1024);
  expect((await sharp(file('watchos/preview-1088.png')).metadata()).width).toBe(1088);
});
