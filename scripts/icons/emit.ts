import type { AliasReference, GeneratedIcon, GeneratedVariant, IconNode, NormalizedBundle, NormalizedIcon, OutputFiles } from './types';
import { identifier, numberText, sha256, snakeName, stableJSON, xmlEscape } from './util';

const banner = '// GENERATED FROM ORIGINAL DUSKMOON YAML — DO NOT EDIT\n';
function q(value: string): string { return JSON.stringify(value); }
function attributes(attrs: Readonly<Record<string,string|number>>): string {
  return Object.keys(attrs).sort().map(name => name + '="' + xmlEscape(attrs[name]) + '"').join(' ');
}
export function emitSVG(icon: NormalizedIcon, name: string): string {
  const variant = icon.variants[name];
  const nodes = variant.nodes.map(node => '  <' + node.tag + ' ' + attributes(node.attrs) + '/>').join('\n');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + icon.viewBox.map(value => numberText(value)).join(' ') + '" ' + attributes(variant.style) + '>\n' + nodes + '\n</svg>\n';
}
function generatedIcon(icon: NormalizedIcon): GeneratedIcon {
  const { source: _source, provenance: _provenance, variants, ...metadata } = icon;
  return { ...metadata, variants: Object.fromEntries(Object.keys(variants).sort().map(name => [name, { ...variants[name], svg: emitSVG(icon,name) }])) };
}
const tsTypes = banner + [
  'export type IconAttribute = string | number;',
  "export type IconNode = Readonly<{ tag: 'path' | 'line' | 'rect' | 'circle' | 'ellipse' | 'polyline' | 'polygon'; attrs: Readonly<Record<string, IconAttribute>> }>;",
  'export type IconVariant = Readonly<{ style: Readonly<Record<string, IconAttribute>>; nodes: readonly IconNode[]; svg: string }>;',
  "export type IconDefinition = Readonly<{ id: string; category: string; labels: Readonly<Record<string, string>>; phase?: 'P0' | 'P1' | 'brand'; viewBox: readonly [number, number, number, number]; rtl: 'none' | 'mirror'; status: string; defaultVariant: string; variants: Readonly<Record<string, IconVariant>> }>;",
  "export type IconReference = Readonly<{ target: string; variant: string; direction: 'none' | 'mirror' }>;",
  '',
].join('\n');
function emitTypeScript(bundle: NormalizedBundle, icons: readonly GeneratedIcon[], out: Record<string,string>): void {
  out['ts/types.ts'] = tsTypes;
  out['ts/names.ts'] = banner + 'export const iconNames = ' + stableJSON(icons.map(icon => icon.id), true) + ' as const;\nexport type IconName = typeof iconNames[number];\n';
  out['ts/aliases.ts'] = banner + "import type { IconReference } from './types.js';\nexport const aliases: Readonly<Record<string, IconReference>> = " + stableJSON(bundle.aliases, true) + ';\n';
  out['ts/roles.ts'] = banner + "import type { IconReference } from './types.js';\nexport const roles: Readonly<Record<string, IconReference>> = " + stableJSON(bundle.roles, true) + ';\n';
  const available = Object.fromEntries(icons.map(icon => [icon.id, { defaultVariant: icon.defaultVariant, variants: Object.keys(icon.variants) }]));
  out['ts/resolve.ts'] = banner + [
    "import type { IconReference } from './types.js';",
    "import { aliases } from './aliases.js';",
    "import { roles } from './roles.js';",
    'const available: Readonly<Record<string, { readonly defaultVariant: string; readonly variants: readonly string[] }>> = ' + stableJSON(available,true) + ';',
    'export function resolveIconReference(name: string, variant?: string): IconReference | undefined {',
    "  const canonical = name.includes(':') ? name : 'ui:' + name;",
    "  const roleName = name.startsWith('role:') ? name.slice(5) : name;",
    '  const reference = Object.hasOwn(available, canonical) ? { target: canonical, variant: available[canonical].defaultVariant, direction: "none" as const } : Object.hasOwn(roles,roleName) ? roles[roleName] : Object.hasOwn(aliases,name) ? aliases[name] : undefined;',
    '  if (!reference) return undefined;',
    '  const selected = variant ?? reference.variant;',
    '  return available[reference.target].variants.includes(selected) ? { ...reference, variant: selected } : undefined;',
    '}',
    '',
  ].join('\n');
  out['ts/index.ts'] = banner + [
    "export type { IconAttribute, IconNode, IconVariant, IconDefinition, IconReference } from './types.js';",
    "export { iconNames } from './names.js';",
    "export type { IconName } from './names.js';",
    "export { aliases } from './aliases.js';",
    "export { roles } from './roles.js';",
    "export { resolveIconReference } from './resolve.js';",
    '',
  ].join('\n');
  const imports = icons.map((icon,index) => 'import icon' + index + ' from ' + q('./' + icon.id.replace(':','/') + '.js') + ';');
  out['ts/registry.ts'] = banner + [
    "import type { IconDefinition } from './types.js';",
    ...imports,
    "export { aliases } from './aliases.js';",
    "export { roles } from './roles.js';",
    "export { resolveIconReference } from './resolve.js';",
    'export const icons: Readonly<Record<string, IconDefinition>> = {',
    ...icons.map((icon,index) => '  ' + q(icon.id) + ': icon' + index + ','),
    '};',
    'export function getIcon(id: string): IconDefinition | undefined { return Object.hasOwn(icons,id) ? icons[id] : undefined; }',
    '',
  ].join('\n');
  for (const icon of icons) {
    out['ts/' + icon.id.replace(':','/') + '.ts'] = banner + "import type { IconDefinition } from '../types.js';\nexport const icon: IconDefinition = " + stableJSON(icon,true) + ';\nexport default icon;\n';
  }
}
function emitJavaScript(bundle: NormalizedBundle, icons: readonly GeneratedIcon[], out: Record<string,string>): void {
  out['js/names.js'] = banner + 'export const iconNames = ' + stableJSON(icons.map(icon => icon.id),true) + ';\n';
  out['js/aliases.js'] = banner + 'export const aliases = ' + stableJSON(bundle.aliases,true) + ';\n';
  out['js/roles.js'] = banner + 'export const roles = ' + stableJSON(bundle.roles,true) + ';\n';
  const available = Object.fromEntries(icons.map(icon => [icon.id,{defaultVariant:icon.defaultVariant,variants:Object.keys(icon.variants)}]));
  out['js/resolve.js'] = banner + [
    "import { aliases } from './aliases.js';",
    "import { roles } from './roles.js';",
    'const available = ' + stableJSON(available,true) + ';',
    'export function resolveIconReference(name, variant) {',
    '  if (typeof name !== "string") return undefined;',
    "  const canonical = name.includes(':') ? name : 'ui:' + name;",
    "  const roleName = name.startsWith('role:') ? name.slice(5) : name;",
    '  const reference = Object.hasOwn(available, canonical) ? { target: canonical, variant: available[canonical].defaultVariant, direction: "none" } : Object.hasOwn(roles,roleName) ? roles[roleName] : Object.hasOwn(aliases,name) ? aliases[name] : undefined;',
    '  if (!reference) return undefined;',
    '  const selected = variant ?? reference.variant;',
    '  return available[reference.target].variants.includes(selected) ? { ...reference, variant: selected } : undefined;',
    '}',
    '',
  ].join('\n');
  out['js/index.js'] = banner + [
    "export { iconNames } from './names.js';",
    "export { aliases } from './aliases.js';",
    "export { roles } from './roles.js';",
    "export { resolveIconReference } from './resolve.js';",
    '',
  ].join('\n');
  out['js/registry.js'] = banner + [
    ...icons.map((icon,index) => 'import icon' + index + ' from ' + q('./' + icon.id.replace(':','/') + '.js') + ';'),
    "export { aliases } from './aliases.js';",
    "export { roles } from './roles.js';",
    "export { resolveIconReference } from './resolve.js';",
    'export const icons = {',
    ...icons.map((icon,index) => '  ' + q(icon.id) + ': icon' + index + ','),
    '};',
    'export function getIcon(id) { return Object.hasOwn(icons,id) ? icons[id] : undefined; }',
    '',
  ].join('\n');
  for (const icon of icons) out['js/' + icon.id.replace(':','/') + '.js'] = banner + 'export const icon = ' + stableJSON(icon,true) + ';\nexport default icon;\n';
}
function elixir(value: unknown): string {
  if (value === null || value === undefined) return 'nil';
  if (typeof value === 'string') return q(value).replaceAll('#{','\\#{');
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return '[' + value.map(elixir).join(', ') + ']';
  return '%{' + Object.keys(value as object).sort().map(key => elixir(key) + ' => ' + elixir((value as Record<string,unknown>)[key])).join(', ') + '}';
}
function emitElixir(bundle: NormalizedBundle, icons: readonly GeneratedIcon[]): string {
  return [
    '# GENERATED FROM ORIGINAL DUSKMOON YAML — DO NOT EDIT',
    'defmodule Duskmoon.Icons.Generated do',
    '  @moduledoc "Generated original icon data. All public map keys are strings."',
    '  @icons ' + elixir(Object.fromEntries(icons.map(icon => [icon.id,icon]))),
    '  @aliases ' + elixir(bundle.aliases),
    '  @roles ' + elixir(bundle.roles),
    '  @metadata ' + elixir({schemaVersion:bundle.schemaVersion,catalogVersion:bundle.catalogVersion,generatorVersion:bundle.generatorVersion,contentHash:bundle.contentHash,sourceHash:bundle.sourceHash}),
    '  def all, do: @icons',
    '  def icons, do: @icons',
    '  def get(id) when is_binary(id), do: Map.get(@icons, id)',
    '  def get(_), do: nil',
    '  def aliases, do: @aliases',
    '  def roles, do: @roles',
    '  def metadata, do: @metadata',
    '  def resolve(name, variant \\\\ nil)',
    '  def resolve(name, variant) when is_binary(name) and (is_nil(variant) or is_binary(variant)) do',
    '    canonical = if String.contains?(name, ":"), do: name, else: "ui:" <> name',
    '    role = String.replace_prefix(name, "role:", "")',
    '    reference = cond do',
    '      Map.has_key?(@icons, canonical) -> %{"target" => canonical, "variant" => @icons[canonical]["defaultVariant"], "direction" => "none"}',
    '      Map.has_key?(@roles, role) -> @roles[role]',
    '      Map.has_key?(@aliases, name) -> @aliases[name]',
    '      true -> nil',
    '    end',
    '    if reference do',
    '      selected = variant || reference["variant"]',
    '      if Map.has_key?(@icons[reference["target"]]["variants"], selected), do: Map.put(reference, "variant", selected), else: nil',
    '    end',
    '  end',
    '  def resolve(_, _), do: nil',
    'end',
    '',
  ].join('\n');
}
const dartTypes = banner + [
  'final class IconNode {',
  '  const IconNode({required this.tag, required this.attrs});',
  '  final String tag;',
  '  final Map<String, Object> attrs;',
  '}',
  'final class IconVariant {',
  '  const IconVariant({required this.style, required this.nodes, required this.svg});',
  '  final Map<String, Object> style;',
  '  final List<IconNode> nodes;',
  '  final String svg;',
  '}',
  'final class IconDefinition {',
  '  const IconDefinition({required this.id, required this.category, required this.labels, this.phase, required this.viewBox, required this.rtl, required this.status, required this.defaultVariant, required this.variants});',
  '  final String id;',
  '  final String category;',
  '  final Map<String, String> labels;',
  '  final String? phase;',
  '  final List<double> viewBox;',
  '  final String rtl;',
  '  final String status;',
  '  final String defaultVariant;',
  '  final Map<String, IconVariant> variants;',
  '}',
  'final class IconReference {',
  '  const IconReference({required this.target, required this.variant, this.direction = "none"});',
  '  final String target;',
  '  final String variant;',
  '  final String direction;',
  '}',
  '',
].join('\n');
function dartString(value: string): string { return q(value).replaceAll('$','\\$'); }
function dartMap(value: Readonly<Record<string,string|number>>, type = 'Object'): string {
  return '<String, ' + type + '>{' + Object.keys(value).sort().map(key => dartString(key) + ': ' + (typeof value[key] === 'string' ? dartString(value[key] as string) : String(value[key]))).join(', ') + '}';
}
function dartIcon(icon: GeneratedIcon): string {
  return 'IconDefinition(id: ' + dartString(icon.id) + ', category: ' + dartString(icon.category) + ', labels: ' + dartMap(icon.labels,'String') + (icon.phase ? ', phase: ' + dartString(icon.phase) : '') + ', viewBox: <double>[' + icon.viewBox.map(value => numberText(value).includes('.') ? numberText(value) : numberText(value)+'.0').join(', ') + '], rtl: ' + dartString(icon.rtl) + ', status: ' + dartString(icon.status) + ', defaultVariant: ' + dartString(icon.defaultVariant) + ', variants: <String, IconVariant>{' +
    Object.entries(icon.variants).map(([name,variant]) => dartString(name) + ': IconVariant(style: ' + dartMap(variant.style) + ', nodes: <IconNode>[' + variant.nodes.map(node => 'IconNode(tag: ' + dartString(node.tag) + ', attrs: ' + dartMap(node.attrs) + ')').join(', ') + '], svg: ' + dartString(variant.svg) + ')').join(', ') + '})';
}
function dartReferences(name: string, references: Readonly<Record<string,AliasReference>>): string {
  return 'const ' + name + ' = <String, IconReference>{\n' + Object.entries(references).map(([key,ref]) => '  ' + dartString(key) + ': IconReference(target: ' + dartString(ref.target) + ', variant: ' + dartString(ref.variant) + ', direction: ' + dartString(ref.direction) + '),').join('\n') + '\n};\n';
}
function emitDart(bundle: NormalizedBundle, icons: readonly GeneratedIcon[], out: Record<string,string>): void {
  out['dart/icon_definition.dart'] = dartTypes;
  out['dart/icon_id.dart'] = banner + 'enum IconId {\n' + icons.map(icon => '  ' + identifier(icon.id) + '(' + dartString(icon.id) + ')').join(',\n') + ';\n  const IconId(this.value);\n  final String value;\n}\n';
  out['dart/aliases.dart'] = banner + "import 'icon_definition.dart';\n" + dartReferences('aliases',bundle.aliases);
  out['dart/roles.dart'] = banner + "import 'icon_definition.dart';\n" + dartReferences('roles',bundle.roles);
  out['dart/icons.dart'] = banner + "export 'icon_definition.dart';\nexport 'icon_id.dart';\nexport 'aliases.dart';\nexport 'roles.dart';\n";
  out['dart/registry.dart'] = banner + [
    "import 'icon_definition.dart';",
    "export 'aliases.dart';",
    "export 'roles.dart';",
    ...icons.map((icon,index) => "import '" + icon.id.replace(':','/').replaceAll('-','_') + ".dart' as icon" + index + ';'),
    'const icons = <String, IconDefinition>{',
    ...icons.map((icon,index) => '  ' + dartString(icon.id) + ': icon' + index + '.icon,'),
    '};',
    '',
  ].join('\n');
  for (const icon of icons) {
    out['dart/' + icon.id.replace(':','/').replaceAll('-','_') + '.dart'] = banner + "import '../icon_definition.dart';\nconst icon = " + dartIcon(icon) + ';\n';
  }
}
const rustTypes = banner + [
  '#[derive(Debug, Clone, Copy, PartialEq)]',
  "pub struct IconNode { pub tag: &'static str, pub attrs: &'static [(&'static str, &'static str)] }",
  '#[derive(Debug, Clone, Copy, PartialEq)]',
  "pub struct IconVariant { pub name: &'static str, pub style: &'static [(&'static str, &'static str)], pub nodes: &'static [IconNode], pub svg: &'static str }",
  '#[derive(Debug, Clone, Copy, PartialEq)]',
  "pub struct IconDefinition { pub id: &'static str, pub view_box: [f64; 4], pub rtl: bool, pub status: &'static str, pub default_variant: &'static str, pub variants: &'static [IconVariant] }",
  '#[derive(Debug, Clone, Copy, PartialEq)]',
  "pub struct IconAlias { pub name: &'static str, pub target: &'static str, pub variant: &'static str, pub direction: &'static str }",
  '',
].join('\n');
function rustAttrs(attrs: Readonly<Record<string,string|number>>): string {
  return '&[' + Object.keys(attrs).sort().map(key => '(' + q(key) + ', ' + q(String(attrs[key])) + ')').join(', ') + ']';
}
function rustVariant(name: string, variant: GeneratedVariant): string {
  return 'IconVariant { name: ' + q(name) + ', style: ' + rustAttrs(variant.style) + ', nodes: &[' + variant.nodes.map(node => 'IconNode { tag: ' + q(node.tag) + ', attrs: ' + rustAttrs(node.attrs) + ' }').join(', ') + '], svg: ' + q(variant.svg) + ' }';
}
function rustAliases(name: string, aliases: Readonly<Record<string,AliasReference>>): string {
  return "pub static " + name + ": &[IconAlias] = &[\n" + Object.entries(aliases).map(([key,ref]) => '  IconAlias { name: ' + q(key) + ', target: ' + q(ref.target) + ', variant: ' + q(ref.variant) + ', direction: ' + q(ref.direction) + ' },').join('\n') + '\n];\n';
}
function emitRust(bundle: NormalizedBundle, icons: readonly GeneratedIcon[], out: Record<string,string>): void {
  out['rust/types.rs'] = rustTypes;
  const namespaces = ['ui','brand'].filter(namespace => icons.some(icon => icon.id.startsWith(namespace + ':')));
  out['rust/mod.rs'] = banner + [
    'pub mod types;',
    ...namespaces.map(namespace => 'pub mod ' + namespace + ' {\n' + icons.filter(icon => icon.id.startsWith(namespace+':')).map(icon => '  pub mod ' + snakeName(icon.id.split(':')[1]) + ';').join('\n') + '\n}'),
    'pub mod registry;',
    'pub use self::types::{IconAlias, IconDefinition, IconNode, IconVariant};',
    'pub use self::registry::{get, ICONS, ALIASES, ROLES};',
    '',
  ].join('\n');
  out['rust/registry.rs'] = banner + [
    'use super::types::{IconAlias, IconDefinition};',
    'pub static ICONS: &[&IconDefinition] = &[',
    ...icons.map(icon => '  &super::' + icon.id.split(':')[0] + '::' + snakeName(icon.id.split(':')[1]) + '::ICON,'),
    '];',
    rustAliases('ALIASES',bundle.aliases),
    rustAliases('ROLES',bundle.roles),
    "pub fn get(id: &str) -> Option<&'static IconDefinition> { ICONS.iter().copied().find(|icon| icon.id == id) }",
    '',
  ].join('\n');
  for (const icon of icons) {
    out['rust/' + icon.id.replace(':','/').replaceAll('-','_') + '.rs'] = banner + [
      'use super::super::types::{IconDefinition, IconNode, IconVariant};',
      'pub static ICON: IconDefinition = IconDefinition {',
      '  id: ' + q(icon.id) + ',',
      '  view_box: [' + icon.viewBox.map(value => numberText(value).includes('.') ? numberText(value) : numberText(value)+'.0').join(', ') + '],',
      '  rtl: ' + String(icon.rtl === 'mirror') + ',',
      '  status: ' + q(icon.status) + ',',
      '  default_variant: ' + q(icon.defaultVariant) + ',',
      '  variants: &[' + Object.entries(icon.variants).map(([name,variant]) => rustVariant(name,variant)).join(', ') + '],',
      '};',
      '',
    ].join('\n');
  }
}
function emitCSS(icons: readonly GeneratedIcon[]): string {
  return '/* GENERATED FROM ORIGINAL DUSKMOON YAML — DO NOT EDIT */\n' +
    '.dm-icon { display: inline-block; width: 1em; height: 1em; background-color: currentColor; mask-repeat: no-repeat; mask-position: center; mask-size: contain; -webkit-mask-repeat: no-repeat; -webkit-mask-position: center; -webkit-mask-size: contain; }\n' +
    icons.filter(icon => icon.id.startsWith('ui:')).flatMap(icon => Object.keys(icon.variants).map(variant => {
      const suffix = variant === icon.defaultVariant ? '' : '.' + variant;
      const classSuffix = variant === icon.defaultVariant ? '' : '-' + variant;
      const url = '../svg/ui/' + icon.id.slice(3) + suffix + '.svg';
      return '.dm-icon--' + icon.id.slice(3) + classSuffix + ' { mask-image: url("' + url + '"); -webkit-mask-image: url("' + url + '"); }';
    })).join('\n') + '\n';
}
export function buildOutputs(bundle: NormalizedBundle): OutputFiles {
  const out: Record<string,string> = {};
  const icons = bundle.icons.map(generatedIcon);
  const entries = bundle.icons.map(icon => {
    const base = icon.id.replace(':','/');
    const svg: Record<string,string> = {};
    for (const name of Object.keys(icon.variants)) {
      const file = 'svg/' + base + (name === icon.defaultVariant ? '' : '.' + name) + '.svg';
      svg[name] = file;
      out[file] = emitSVG(icon,name);
    }
    const generated = icons.find(item => item.id === icon.id)!;
    const jsonFile = 'json/' + base + '.json';
    out[jsonFile] = stableJSON(generated,true) + '\n';
    return { id: icon.id, source: icon.source, viewBox: icon.viewBox, rtl: icon.rtl, status: icon.status, variants: Object.keys(icon.variants), defaultVariant: icon.defaultVariant, hash: sha256(stableJSON(icon)), files: { json:jsonFile, typescript:'ts/'+base+'.ts', javascript:'js/'+base+'.js', dart:'dart/'+base.replaceAll('-','_')+'.dart', rust:'rust/'+base.replaceAll('-','_')+'.rs', svg } };
  });
  const metadata = {schemaVersion:bundle.schemaVersion,catalogVersion:bundle.catalogVersion,generatorVersion:bundle.generatorVersion,contentHash:bundle.contentHash};
  out['json/registry.json'] = stableJSON({...metadata,icons:Object.fromEntries(icons.map(icon => [icon.id,icon])),aliases:bundle.aliases,roles:bundle.roles},true) + '\n';
  out['json/aliases.json'] = stableJSON(bundle.aliases,true) + '\n';
  out['json/roles.json'] = stableJSON(bundle.roles,true) + '\n';
  emitTypeScript(bundle,icons,out);
  emitJavaScript(bundle,icons,out);
  out['elixir/icons.ex'] = emitElixir(bundle,icons);
  emitDart(bundle,icons,out);
  emitRust(bundle,icons,out);
  out['css/icons.css'] = emitCSS(icons);
  const files = Object.fromEntries(Object.keys(out).sort().map(path => [path,sha256(out[path])]));
  const manifest = { ...metadata, sourceHash:bundle.sourceHash, iconCount:icons.length, uiCount:icons.filter(icon => icon.id.startsWith('ui:')).length, brandAssetCount:icons.filter(icon => icon.id.startsWith('brand:')).length, variantCount:icons.reduce((total,icon) => total + Object.keys(icon.variants).length,0), icons:entries, aliases:bundle.aliases, roles:bundle.roles, files, managedPaths:[...Object.keys(out),'manifest.json'].sort() };
  out['manifest.json'] = stableJSON(manifest,true) + '\n';
  return Object.fromEntries(Object.keys(out).sort().map(path => [path,out[path]]));
}
