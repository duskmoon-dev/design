import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { readSources } from './icons/build';
import { requireRecord, requireString } from './icons/util';
import type { GeneratedIcon as Definition, GeneratedVariant as Variant, IconNode as Node } from './icons/types';

const xml = (v: unknown) => String(v).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function pathData(node: Node): string {
  const a = node.attrs;
  const n = (key: string, fallback = 0) => Number(a[key] ?? fallback);
  if (node.tag === 'path') return String(a.d);
  if (node.tag === 'line') return `M ${n('x1')} ${n('y1')} L ${n('x2')} ${n('y2')}`;
  if (node.tag === 'circle' || node.tag === 'ellipse') {
    const x = n('cx'), y = n('cy'), rx = n(node.tag === 'circle' ? 'r' : 'rx'), ry = n(node.tag === 'circle' ? 'r' : 'ry');
    return `M ${x - rx} ${y} A ${rx} ${ry} 0 1 0 ${x + rx} ${y} A ${rx} ${ry} 0 1 0 ${x - rx} ${y} Z`;
  }
  if (node.tag === 'polyline' || node.tag === 'polygon') {
    const points = String(a.points).trim().split(/[\s,]+/).map(Number);
    return points.map((v, i) => i % 2 === 0 ? `${i ? 'L' : 'M'} ${v} ${points[i + 1]}` : '').filter(Boolean).join(' ') + (node.tag === 'polygon' ? ' Z' : '');
  }
  if (node.tag === 'rect') {
    const x = n('x'), y = n('y'), w = n('width'), h = n('height'), r = Math.min(n('rx'), w / 2, h / 2);
    if (!r) return `M ${x} ${y} L ${x+w} ${y} L ${x+w} ${y+h} L ${x} ${y+h} Z`;
    return `M ${x+r} ${y} L ${x+w-r} ${y} Q ${x+w} ${y} ${x+w} ${y+r} L ${x+w} ${y+h-r} Q ${x+w} ${y+h} ${x+w-r} ${y+h} L ${x+r} ${y+h} Q ${x} ${y+h} ${x} ${y+h-r} L ${x} ${y+r} Q ${x} ${y} ${x+r} ${y} Z`;
  }
  throw new Error(`Unsupported Android vector node: ${node.tag}`);
}

// Fit the complete source viewBox into the target square without cropping or stretching.
function placement([x, y, w, h]: Definition['viewBox'], canvas: number, fraction: number) {
  const scale = canvas * fraction / Math.max(w, h);
  return { scale, dx: canvas / 2 - scale * (x + w / 2), dy: canvas / 2 - scale * (y + h / 2) };
}

function androidVector(icon: Definition, variant: Variant, dp: number, safe: number): string {
  const { scale, dx, dy } = placement(icon.viewBox, 1024, safe / dp);
  const paths = variant.nodes.map(node => {
    const a = { ...variant.style, ...node.attrs };
    const paint = (value: unknown) => value === 'none' || value == null ? '#00000000' : value === 'currentColor' ? '#FFFFFFFF' : String(value);
    return `    <path android:pathData="${xml(pathData(node))}" android:fillColor="${paint(a.fill)}" android:strokeColor="${paint(a.stroke)}" android:strokeWidth="${xml(a['stroke-width'] ?? 0)}" android:strokeLineCap="${xml(a['stroke-linecap'] ?? 'round')}" android:strokeLineJoin="${xml(a['stroke-linejoin'] ?? 'round')}" android:fillType="${a['fill-rule'] === 'evenodd' ? 'evenOdd' : 'nonZero'}"/>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="1024" android:viewportHeight="1024">\n  <group android:scaleX="${scale}" android:scaleY="${scale}" android:translateX="${dx}" android:translateY="${dy}">\n${paths}\n  </group>\n</vector>\n`;
}

function composition(icon: Definition, variant: Variant, background: string, fraction: number, canvas = 1024): string {
  const { scale, dx, dy } = placement(icon.viewBox, canvas, fraction);
  // Retain inherited paint, including strokes, even when the outer SVG is replaced.
  const attrs = (a: Node['attrs']) => Object.entries(a).map(([key, value]) => `${key}="${xml(value)}"`).join(' ');
  const shapes = variant.nodes.map(node => `<${node.tag} ${attrs(node.attrs)}/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas} ${canvas}"><rect width="${canvas}" height="${canvas}" fill="${xml(background)}"/><g transform="translate(${dx} ${dy}) scale(${scale})" ${attrs(variant.style)}>${shapes}</g></svg>\n`;
}

function pixelSize(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > 4096) {
    throw new Error('Brand export size must be a positive integer up to 4096');
  }
  return value;
}

function sizes(value: unknown): number[] {
  if (!Array.isArray(value)) throw new Error('Expected a list of brand export sizes');
  return [...new Set(value.map(pixelSize))];
}

function square(value: unknown): number {
  if (!Array.isArray(value) || value.length !== 2 || value[0] !== value[1]) throw new Error('Expected a square canvas');
  return pixelSize(value[0]);
}

function safeOutput(root: string, path: string): string {
  const file = resolve(root, path);
  if (!file.startsWith(resolve(root) + sep)) throw new Error('Brand output path escaped its root');
  return file;
}

/** Build review assets only. No signing, store submission, or remote deployment. */
export async function exportBrandAssets(root = join(import.meta.dir, '..')): Promise<void> {
  const { catalog: { icons, contentHash }, brands } = readSources(root);
  const byId = new Map(icons.map(icon => [icon.id, icon]));
  const out = join(root, '_site/icons/brands');
  const managed = new Map<string, Buffer>();
  const products = new Set<string>();
  for (const profile of brands) {
    requireRecord(profile, 'brand-profile');
    const { product, assets, profiles, background } = profile;
    requireString(product, 'brand-profile.product');
    if (!/^[a-z][a-z0-9_-]*$/.test(product) || products.has(product)) throw new Error('Invalid or duplicate brand product: ' + product);
    products.add(product);
    requireRecord(assets, product + '.assets');
    requireRecord(profiles, product + '.profiles');
    const add = (path: string, data: string | Buffer) => {
      managed.set(`${product}/${path}`, Buffer.isBuffer(data) ? data : Buffer.from(data));
    };
    const png = async (path: string, svg: string, size: number) => {
      // Rasterize directly at target resolution, including sources smaller than the output.
      const sized = svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
      add(path, await sharp(Buffer.from(sized)).png().toBuffer());
    };
    const asset = (id: unknown) => {
      requireString(id, product + '.asset');
      const definition = byId.get(id);
      if (!id.startsWith('brand:') || !definition) throw new Error(product + ': missing brand asset ' + id);
      return definition;
    };
    const icon = asset(assets.mark);
    const variant = (name: string) => {
      if (!Object.hasOwn(icon.variants, name)) throw new Error(product + ': missing variant ' + name);
      return icon.variants[name];
    };
    const bg = () => {
      if (typeof background !== 'string' || !/^#[a-f0-9]{6}$/i.test(background)) throw new Error(product + ': invalid background');
      return background;
    };
    const app = (scale: number) => composition(icon, variant('reversed'), bg(), scale);
    const optical = (size: number) => variant(size <= 32 && icon.variants.small ? 'small' : 'mark');
    for (const id of Object.values(assets)) {
      const definition = asset(id);
      for (const [name, value] of Object.entries(definition.variants)) {
        add(`svg/${definition.id.slice(6)}.${name}.svg`, value.svg);
      }
    }
    const notes = ['These assets are drafts for review. Adoption and device testing are separate steps.'];
    for (const [platform, config] of Object.entries(profiles)) {
      if (config === false || config === null) continue;
      requireRecord(config, product + '.' + platform);
      if (platform === 'source') continue;
      if (platform === 'avatar' || platform === 'extension' || platform === 'desktop') {
        for (const size of sizes(config.sizes)) {
          await png(`${platform}/icon-${size}.png`, composition(icon, optical(size), 'none', 1), size);
          if (platform === 'desktop' && config.trayVariant !== undefined) {
            requireString(config.trayVariant, product + '.desktop.trayVariant');
            await png(`desktop/tray-${size}.png`, composition(icon, variant(config.trayVariant), 'none', 1), size);
          }
        }
      } else if (platform === 'web') {
        for (const size of sizes(config.faviconSizes ?? [])) {
          await png(`web/favicon-${size}.png`, composition(icon, icon.variants.small ?? variant('mark'), 'none', 1), size);
        }
        const manifestSizes = sizes(config.manifestSizes ?? []);
        if (!manifestSizes.length) continue;
        const radius = config.maskableSafeRadius ?? 0.4;
        if (typeof radius !== 'number' || !(radius > 0 && radius <= 0.5)) throw new Error(product + ': invalid maskableSafeRadius');
        // Inscribe the square in the safe circle, rounding down to keep the legacy 0.56 scale.
        const scale = Math.floor(radius * Math.SQRT2 * 100) / 100;
        if (!scale) throw new Error(product + ': maskableSafeRadius is too small');
        const entries = [];
        for (const [name, fraction] of [['icon', 0.82], ['maskable', scale]] as const) {
          const svg = app(fraction);
          add(`web/${name === 'icon' ? 'app' : name}.svg`, svg);
          for (const size of manifestSizes) {
            const src = `${name}-${size}.png`;
            await png('web/' + src, svg, size);
            entries.push({ src, sizes: `${size}x${size}`, type: 'image/png', purpose: name === 'icon' ? 'any' : 'maskable' });
          }
        }
        add('web/manifest-icons.json', JSON.stringify({ icons: entries }, null, 2) + '\n');
        notes.push(`Web maskable artwork uses a full-canvas scale of ${scale}.`);
      } else if (platform === 'android') {
        const dp = pixelSize(config.canvasDp ?? 108), safe = pixelSize(config.safeDiameterDp ?? 66);
        if (safe > dp) throw new Error(product + ': Android safe diameter exceeds the canvas');
        const layers = config.layers ?? ['background', 'foreground', 'monochrome'];
        if (!Array.isArray(layers) || !layers.includes('background') || !layers.includes('foreground')) {
          throw new Error(product + ': Android requires background and foreground');
        }
        const vector = androidVector(icon, variant('reversed'), dp, safe);
        add('android/drawable/ic_launcher_foreground.xml', vector);
        add('android/values/colors.xml', `<resources><color name="duskmoon_icon_background">${bg()}</color></resources>\n`);
        const adaptive = (extra: string) => `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/duskmoon_icon_background"/><foreground android:drawable="@drawable/ic_launcher_foreground"/>${extra}</adaptive-icon>\n`;
        add('android/mipmap-anydpi-v26/ic_launcher.xml', adaptive(''));
        if (layers.includes('monochrome')) {
          add('android/drawable/ic_launcher_monochrome.xml', vector);
          add('android/mipmap-anydpi-v33/ic_launcher.xml', adaptive('<monochrome android:drawable="@drawable/ic_launcher_monochrome"/>'));
        }
        notes.push(`Android uses a ${dp}dp canvas with a centred ${safe}dp foreground region.`);
      } else if (platform === 'watchos') {
        const canvas = square(config.canvas ?? [1088, 1088]);
        await png(`watchos/preview-${canvas}.png`, app(0.82), canvas);
      } else if (platform === 'apple' || platform === 'ios') {
        const canvas = square(config.canvas ?? [1024, 1024]);
        const layers = config.layers ?? ['background', 'foreground'];
        if (!Array.isArray(layers) || !layers.length || layers.some(layer => !['background', 'foreground'].includes(layer))) {
          throw new Error(product + ': invalid Apple layers');
        }
        if (layers.includes('background')) {
          add(`${platform}/background.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas} ${canvas}"><rect width="${canvas}" height="${canvas}" fill="${bg()}"/></svg>\n`);
        }
        if (layers.includes('foreground')) {
          const reversed = variant('reversed');
          const native = icon.viewBox.join(' ') === `0 0 ${canvas} ${canvas}`;
          add(`${platform}/foreground.svg`, native ? reversed.svg : composition(icon, reversed, 'none', 1, canvas));
        }
        if (layers.includes('background') && layers.includes('foreground')) await png(`${platform}/preview-${canvas}.png`, app(0.82), canvas);
        add(`${platform}/layers.json`, JSON.stringify({
          profileVersion: profile.profileVersion, canvas: [canvas, canvas],
          layers: layers.map((layer, order) => ({ file: layer + '.svg', order })),
          status: 'source-layers-only-composer-xcode-not-validated', systemMask: true,
        }, null, 2) + '\n');
        notes.push('Apple layers have not been validated in Icon Composer or Xcode.');
      } else {
        throw new Error(product + ': unknown brand profile ' + platform);
      }
    }
    add('README.md', `# ${profile.label} — draft export\n\n${notes.join('\n\n')}\n\nSource content hash: ${contentHash}\n`);
  }
  mkdirSync(out, { recursive: true });
  const manifestPath = join(out, 'export-manifest.json');
  const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).files ?? {} : {};
  for (const path of Object.keys(previous)) if (!managed.has(path)) rmSync(safeOutput(out, path), { force: true });
  const hashes: Record<string,string>={};
  for (const [path,bytes] of [...managed.entries()].sort(([a],[b])=>a.localeCompare(b))) {
    const file = safeOutput(out,path);mkdirSync(join(file,'..'),{recursive:true});writeFileSync(file,bytes);
    hashes[path]=createHash('sha256').update(bytes).digest('hex');
  }
  writeFileSync(manifestPath, JSON.stringify({profileVersion:'0.1.0-draft',sourceContentHash:contentHash,brandCount:products.size,files:hashes},null,2)+'\n');
  console.log(`Built ${managed.size} draft brand files for ${products.size} profiles`);
}

if (import.meta.main) await exportBrandAssets();
