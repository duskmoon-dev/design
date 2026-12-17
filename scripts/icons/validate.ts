import type { AliasReference, Attributes, IconNode, IconSchema, IconSource, IconTag, LoadedRepository, SourceDocument, ValidatedRepository } from './types';
import { checkNodeGeometry, normalizeAttributes } from './geometry';
import { assertRelativePath, isRecord, requireRecord, requireString } from './util';

const supportedTags = ['path','line','rect','circle','ellipse','polyline','polygon'];
function schemaOf(document: SourceDocument): IconSchema {
  const data = document.value;
  requireRecord(data, document.path);
  if (data.schemaVersion !== 1) throw new Error(document.path + ': unsupported schemaVersion');
  for (const key of ['generatorVersion','idPattern','variantPattern']) requireString(data[key], document.path + '.' + key);
  if (!Number.isInteger(data.numericPrecision) || Number(data.numericPrecision) < 0 || Number(data.numericPrecision) > 8) throw new Error(document.path + ': precision must be 0..8');
  requireRecord(data.nodeAttributes, document.path + '.nodeAttributes');
  for (const tag of supportedTags) {
    if (!Array.isArray(data.nodeAttributes[tag]) || !(data.nodeAttributes[tag] as unknown[]).every(value => typeof value === 'string')) throw new Error(document.path + ': missing node attribute list for ' + tag);
  }
  if (Object.keys(data.nodeAttributes).some(tag => !supportedTags.includes(tag))) throw new Error(document.path + ': unsupported node tag');
  if (!Array.isArray(data.commonAttributes) || !data.commonAttributes.every(value => typeof value === 'string')) throw new Error(document.path + ': invalid commonAttributes');
  if (!Array.isArray(data.statuses) || !data.statuses.every(value => typeof value === 'string')) throw new Error(document.path + ': invalid statuses');
  if (JSON.stringify(data.uiViewBox) !== '[0,0,24,24]') throw new Error(document.path + ': UI viewBox contract must be 0 0 24 24');
  return data as unknown as IconSchema;
}
function iconOf(document: SourceDocument, schema: IconSchema): IconSource {
  const data = document.value;
  const context = document.path;
  requireRecord(data, context);
  if (data.schemaVersion !== 1) throw new Error(context + ': unsupported schemaVersion');
  requireString(data.id, context + '.id');
  if (!new RegExp(schema.idPattern).test(data.id)) throw new Error(context + ': invalid id');
  const brand = data.id.startsWith('brand:');
  requireString(data.category, context + '.category');
  requireRecord(data.labels, context + '.labels');
  for (const language of ['en','zh-CN']) requireString(data.labels[language], context + '.labels.' + language);
  for (const [language, label] of Object.entries(data.labels)) requireString(label, context + '.labels.' + language);
  if (!brand && !['P0','P1'].includes(String(data.phase))) throw new Error(context + ': UI phase must be P0 or P1');
  if (data.phase !== undefined && !(brand ? ['P0','P1','brand'] : ['P0','P1']).includes(String(data.phase))) throw new Error(context + ': unsupported phase');
  if (!['none','mirror'].includes(String(data.rtl))) throw new Error(context + ': rtl must be none or mirror');
  if (!schema.statuses.includes(String(data.status))) throw new Error(context + ': only draft/reviewed/deprecated artwork can be emitted; planned is not runtime artwork');
  if (!Array.isArray(data.viewBox) || data.viewBox.length !== 4 || data.viewBox.some(value => typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1000000) || data.viewBox[2] <= 0 || data.viewBox[3] <= 0) {
    throw new Error(context + ': invalid viewBox');
  }
  if (!brand && JSON.stringify(data.viewBox) !== JSON.stringify(schema.uiViewBox)) throw new Error(context + ': UI viewBox must be 0 0 24 24');
  requireRecord(data.provenance, context + '.provenance');
  for (const field of ['author','method','brief']) requireString(data.provenance[field], context + '.provenance.' + field);
  requireRecord(data.variants, context + '.variants');
  const variants = Object.keys(data.variants);
  if (!variants.length) throw new Error(context + ': no variants');
  if (!brand && !variants.includes('outline')) throw new Error(context + ': UI outline variant is required');
  if (data.defaultVariant !== undefined && (typeof data.defaultVariant !== 'string' || !variants.includes(data.defaultVariant))) throw new Error(context + ': unknown defaultVariant');
  if (!brand && data.defaultVariant !== undefined && data.defaultVariant !== 'outline') throw new Error(context + ': UI defaultVariant must be outline');
  for (const [name, raw] of Object.entries(data.variants)) {
    const variantContext = context + '.variants.' + name;
    if (!new RegExp(schema.variantPattern).test(name)) throw new Error(variantContext + ': invalid variant name');
    requireRecord(raw, variantContext);
    if (!Array.isArray(raw.nodes) || raw.nodes.length === 0) throw new Error(variantContext + ': empty geometry');
    if (Object.keys(raw).some(key => !['nodes','style'].includes(key))) throw new Error(variantContext + ': unsupported variant field');
    if (raw.style !== undefined) {
      requireRecord(raw.style, variantContext + '.style');
      normalizeAttributes(raw.style as Attributes, schema.commonAttributes, variantContext + '.style', schema, brand);
    }
    for (let index = 0; index < raw.nodes.length; index++) {
      const node = raw.nodes[index];
      const nodeContext = variantContext + '.nodes[' + index + ']';
      requireRecord(node, nodeContext);
      if (Object.keys(node).some(key => !['tag','attrs'].includes(key))) throw new Error(nodeContext + ': unsupported node field');
      if (typeof node.tag !== 'string' || !supportedTags.includes(node.tag)) throw new Error(nodeContext + ': unsupported tag');
      requireRecord(node.attrs, nodeContext + '.attrs');
      const attrs = normalizeAttributes(node.attrs as Attributes, [...schema.nodeAttributes[node.tag as IconTag], ...schema.commonAttributes], nodeContext, schema, brand);
      checkNodeGeometry({ tag: node.tag as IconTag, attrs }, nodeContext);
    }
  }
  return data as unknown as IconSource;
}
function referenceOf(raw: unknown, context: string, definitions: ReadonlyMap<string, IconSource>): AliasReference {
  requireRecord(raw, context);
  requireString(raw.target, context + '.target');
  requireString(raw.variant, context + '.variant');
  const target = definitions.get(raw.target);
  if (!target) throw new Error(context + ': target must be an existing canonical id (alias chains are not supported): ' + raw.target);
  if (!Object.hasOwn(target.variants, raw.variant)) throw new Error(context + ': unknown variant ' + raw.variant + ' on ' + raw.target);
  const direction = raw.direction === 'logical-mirror-in-rtl' ? 'mirror' : (raw.direction ?? 'none');
  if (direction !== 'none' && direction !== 'mirror') throw new Error(context + ': direction must be resolved to none or mirror');
  return { target: raw.target, variant: raw.variant, direction };
}
function validateCatalog(document: SourceDocument, definitions: readonly { source: string; icon: IconSource }[]) {
  const catalog = document.value;
  requireRecord(catalog, document.path);
  requireString(catalog.catalogVersion, document.path + '.catalogVersion');
  requireRecord(catalog.uiArtworkLicense, document.path + '.uiArtworkLicense');
  const { spdx, url, credit, source } = catalog.uiArtworkLicense;
  if (spdx !== 'CC-BY-NC-ND-4.0' || url !== 'https://creativecommons.org/licenses/by-nc-nd/4.0/') {
    throw new Error(document.path + ': expected CC BY-NC-ND 4.0 for UI artwork');
  }
  requireString(credit, document.path + '.uiArtworkLicense.credit');
  requireString(source, document.path + '.uiArtworkLicense.source');
  if (!Array.isArray(catalog.icons)) throw new Error(document.path + ': icons must be an array');
  const byId = new Map(definitions.map(definition => [definition.icon.id, definition]));
  const seen = new Set<string>();
  for (const entry of catalog.icons) {
    requireRecord(entry, document.path + '.icons');
    requireString(entry.id, document.path + '.icon.id');
    if (seen.has(entry.id)) throw new Error(document.path + ': duplicate catalog id ' + entry.id);
    seen.add(entry.id);
    const definition = byId.get(entry.id);
    if (!definition) throw new Error(document.path + ': missing artwork for ' + entry.id);
    const source = entry.source ?? entry.plannedSource;
    requireString(source, document.path + '.' + entry.id + '.source');
    assertRelativePath(source);
    if (source !== definition.source) throw new Error(document.path + ': source mismatch for ' + entry.id + ': ' + source + ' != ' + definition.source);
    const variants = entry.variants ?? entry.plannedVariants;
    if (!Array.isArray(variants) || variants.length === 0 || !variants.every(value => typeof value === 'string')) throw new Error(document.path + ': missing variant list for ' + entry.id);
    if (new Set(variants).size !== variants.length) throw new Error(document.path + ': duplicate variant for ' + entry.id);
    if (JSON.stringify([...variants].sort()) !== JSON.stringify(Object.keys(definition.icon.variants).sort())) throw new Error(document.path + ': variants must match artwork for ' + entry.id);
    if (entry.phase !== undefined && entry.phase !== definition.icon.phase) throw new Error(document.path + ': phase mismatch for ' + entry.id);
  }
  for (const definition of definitions) {
    if (definition.icon.id.startsWith('ui:') && !seen.has(definition.icon.id)) throw new Error(document.path + ': uncatalogued UI icon ' + definition.icon.id);
  }
  if (catalog.canonicalCount !== undefined && catalog.canonicalCount !== catalog.icons.length) throw new Error(document.path + ': canonicalCount does not match entries');
  return { catalogVersion: catalog.catalogVersion, uiArtworkLicense: { spdx, url, credit, source } };
}
export function validateRepository(loaded: LoadedRepository): ValidatedRepository {
  const schema = schemaOf(loaded.schema);
  const errors: string[] = [];
  const definitions: { source: string; icon: IconSource }[] = [];
  const byId = new Map<string, IconSource>();
  for (const document of loaded.definitions) {
    try {
      const icon = iconOf(document, schema);
      if (byId.has(icon.id)) throw new Error(document.path + ': duplicate icon id ' + icon.id);
      definitions.push({ source: document.path, icon });
      byId.set(icon.id, icon);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  if (!definitions.length && !errors.length) errors.push('No icon definitions found');
  if (errors.length) throw new Error(errors.join('\n'));
  const catalog = validateCatalog(loaded.catalog, definitions);
  const aliases: Record<string, AliasReference> = {};
  const roles: Record<string, AliasReference> = {};
  if (loaded.roles) {
    const data = loaded.roles.value;
    requireRecord(data, loaded.roles.path);
    if (data.schemaVersion !== 1 || !Array.isArray(data.roles)) throw new Error(loaded.roles.path + ': invalid roles document');
    for (const raw of data.roles) {
      requireRecord(raw, loaded.roles.path);
      requireString(raw.role, loaded.roles.path + '.role');
      if (!/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/.test(raw.role)) throw new Error(loaded.roles.path + ': invalid role name');
      if (Object.hasOwn(roles, raw.role)) throw new Error(loaded.roles.path + ': duplicate role ' + raw.role);
      roles[raw.role] = referenceOf(raw, loaded.roles.path + ':' + raw.role, byId);
    }
  }
  for (const document of loaded.migrations) {
    const data = document.value;
    requireRecord(data, document.path);
    if (data.schemaVersion !== 1 || !Array.isArray(data.aliases)) throw new Error(document.path + ': invalid migration document');
    requireString(data.family, document.path + '.family');
    if (!/^[a-z][a-z0-9-]*$/.test(data.family) || ['ui','brand','role','inline-helper'].includes(data.family)) throw new Error(document.path + ': invalid or unscoped migration family');
    for (const raw of data.aliases) {
      requireRecord(raw, document.path);
      requireString(raw.name, document.path + '.name');
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(raw.name)) throw new Error(document.path + ': invalid alias name');
      const name = data.family + ':' + raw.name;
      if (Object.hasOwn(aliases, name)) throw new Error(document.path + ': duplicate alias ' + name);
      if (raw.status !== undefined && !['reviewed','mapped'].includes(String(raw.status))) throw new Error(document.path + ': unresolved alias cannot enter runtime data');
      aliases[name] = referenceOf(raw, document.path + ':' + name, byId);
    }
  }
  for (const profile of loaded.brandProfiles) {
    if (!isRecord(profile.value) || profile.value.documentType !== 'brand-profile') throw new Error(profile.path + ': invalid brand profile');
  }
  return { schema, ...catalog, definitions, aliases, roles, brandProfiles: loaded.brandProfiles };
}
