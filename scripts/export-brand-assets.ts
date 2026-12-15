import { mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { parse } from 'yaml';
import sharp from 'sharp';

type Node = { tag: string; attrs: Record<string, string | number> };
type Variant = { style: Record<string, string | number>; nodes: Node[]; svg: string };
type Definition = { id: string; viewBox: number[]; variants: Record<string, Variant> };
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

function androidVector(icon: Definition, variant: Variant): string {
  const scale = 66 / 108;
  const offset = 1024 * (1 - scale) / 2;
  const paths = variant.nodes.map(node => {
    const a = { ...variant.style, ...node.attrs };
    const paint = (value: unknown) => value === 'none' || value == null ? '#00000000' : value === 'currentColor' ? '#FFFFFFFF' : String(value);
    return `    <path android:pathData="${xml(pathData(node))}" android:fillColor="${paint(a.fill)}" android:strokeColor="${paint(a.stroke)}" android:strokeWidth="${xml(a['stroke-width'] ?? 0)}" android:strokeLineCap="${xml(a['stroke-linecap'] ?? 'round')}" android:strokeLineJoin="${xml(a['stroke-linejoin'] ?? 'round')}" android:fillType="${a['fill-rule'] === 'evenodd' ? 'evenOdd' : 'nonZero'}"/>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="1024" android:viewportHeight="1024">\n  <group android:scaleX="${scale}" android:scaleY="${scale}" android:translateX="${offset}" android:translateY="${offset}">\n${paths}\n  </group>\n</vector>\n`;
}

function composition(svg: string, background: string, scale: number): string {
  const offset = 1024 * (1 - scale) / 2;
  const inner = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${xml(background)}"/><g transform="translate(${offset} ${offset}) scale(${scale})">${inner}</g></svg>\n`;
}

function safeOutput(root: string, path: string): string {
  const file = resolve(root, path);
  if (!file.startsWith(resolve(root) + sep)) throw new Error('Brand output path escaped its root');
  return file;
}

/** Build review assets only. No signing, store submission, or remote deployment. */
export async function exportBrandAssets(root = join(import.meta.dir, '..')): Promise<void> {
  const registry = JSON.parse(readFileSync(join(root, 'generated/icons/json/registry.json'), 'utf8'));
  const out = join(root, '_site/icons/brands');
  mkdirSync(out, { recursive: true });
  const managed = new Map<string, Buffer>();
  const add = (path: string, data: string | Buffer) => managed.set(path, Buffer.isBuffer(data) ? data : Buffer.from(data));
  for (const product of readdirSync(join(root, 'icons/brands')).sort()) {
    const profile = parse(readFileSync(join(root, 'icons/brands', product, 'manifest.yaml'), 'utf8'));
    const icon = registry.icons[profile.assets.mark] as Definition;
    const mark = icon.variants.mark, reversed = icon.variants.reversed;
    for (const asset of Object.values(profile.assets) as string[]) {
      const definition = registry.icons[asset] as Definition;
      for (const [variant, value] of Object.entries(definition.variants)) {
        add(`${product}/svg/${asset.slice(6)}.${variant}.svg`, value.svg);
      }
    }
    const app = composition(reversed.svg, profile.background, 0.82);
    const maskable = composition(reversed.svg, profile.background, 0.56);
    add(`${product}/web/app.svg`, app);
    add(`${product}/web/maskable.svg`, maskable);
    for (const size of [192, 512]) {
      add(`${product}/web/icon-${size}.png`, await sharp(Buffer.from(app)).resize(size, size).png().toBuffer());
      add(`${product}/web/maskable-${size}.png`, await sharp(Buffer.from(maskable)).resize(size, size).png().toBuffer());
    }
    for (const size of [16, 32, 48]) {
      const small = icon.variants.small ?? mark;
      add(`${product}/web/favicon-${size}.png`, await sharp(Buffer.from(small.svg)).resize(size, size).png().toBuffer());
    }
    add(`${product}/web/manifest-icons.json`, JSON.stringify({icons:[
      ...[192,512].map(size=>({src:`icon-${size}.png`,sizes:`${size}x${size}`,type:'image/png',purpose:'any'})),
      ...[192,512].map(size=>({src:`maskable-${size}.png`,sizes:`${size}x${size}`,type:'image/png',purpose:'maskable'})),
    ]},null,2)+'\n');
    add(`${product}/android/drawable/ic_launcher_foreground.xml`, androidVector(icon, reversed));
    add(`${product}/android/drawable/ic_launcher_monochrome.xml`, androidVector(icon, reversed));
    add(`${product}/android/values/colors.xml`, `<resources><color name="duskmoon_icon_background">${profile.background}</color></resources>\n`);
    add(`${product}/android/mipmap-anydpi-v26/ic_launcher.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/duskmoon_icon_background"/><foreground android:drawable="@drawable/ic_launcher_foreground"/></adaptive-icon>\n');
    add(`${product}/android/mipmap-anydpi-v33/ic_launcher.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/duskmoon_icon_background"/><foreground android:drawable="@drawable/ic_launcher_foreground"/><monochrome android:drawable="@drawable/ic_launcher_monochrome"/></adaptive-icon>\n');
    add(`${product}/apple/background.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${profile.background}"/></svg>\n`);
    add(`${product}/apple/foreground.svg`, reversed.svg);
    add(`${product}/apple/preview-1024.png`, await sharp(Buffer.from(app)).resize(1024, 1024).png().toBuffer());
    add(`${product}/apple/layers.json`, JSON.stringify({profileVersion:profile.profileVersion,canvas:[1024,1024],layers:[{file:'background.svg',order:0},{file:'foreground.svg',order:1}],status:'source-layers-only-composer-xcode-not-validated',systemMask:true},null,2)+'\n');
    add(`${product}/README.md`, `# ${profile.label} — draft export\n\nThese are review assets, not an adopted brand or a store submission.\n\nWeb maskable artwork fits inside the central safe circle (full-canvas scale 0.56).\nAndroid drawables use a 108dp canvas and center the entire source in the 66dp region.\nApple layers can be imported into Icon Composer; Composer/Xcode and device rendering have not been validated here.\n\nSource content hash: ${registry.contentHash}\n`);
  }
  const manifestPath = join(out, 'export-manifest.json');
  const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).files ?? {} : {};
  for (const path of Object.keys(previous)) if (!managed.has(path)) rmSync(safeOutput(out, path), { force: true });
  const hashes: Record<string,string>={};
  for (const [path,bytes] of [...managed.entries()].sort(([a],[b])=>a.localeCompare(b))) {
    const file = safeOutput(out,path);mkdirSync(join(file,'..'),{recursive:true});writeFileSync(file,bytes);
    hashes[path]=createHash('sha256').update(bytes).digest('hex');
  }
  writeFileSync(manifestPath, JSON.stringify({profileVersion:'0.1.0-draft',sourceContentHash:registry.contentHash,brandCount:8,files:hashes},null,2)+'\n');
  console.log(`Built ${managed.size} draft brand files for Web, Android and Apple layers`);
}

if (import.meta.main) await exportBrandAssets();
