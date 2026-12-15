import type { IconNode, IconTag, NormalizedBundle, NormalizedIcon, ValidatedRepository } from './types';
import { normalizeAttributes } from './geometry';
import { sha256, sortedRecord, stableJSON, stableValue } from './util';

export function normalizeRepository(validated: ValidatedRepository): NormalizedBundle {
  const { schema } = validated;
  const icons: NormalizedIcon[] = [...validated.definitions].sort((a,b) => a.icon.id.localeCompare(b.icon.id, 'en')).map(({source, icon}) => {
    const brand = icon.id.startsWith('brand:');
    const variants = Object.fromEntries(Object.keys(icon.variants).sort().map(name => {
      const variant = icon.variants[name];
      const defaults = name === 'outline' ? schema.variantDefaults.outline : schema.variantDefaults.solid;
      const style = normalizeAttributes({ ...defaults, ...variant.style }, schema.commonAttributes, icon.id + '.' + name + '.style', schema, brand);
      const nodes: IconNode[] = variant.nodes.map((node,index) => ({
        tag: node.tag,
        attrs: normalizeAttributes(node.attrs, [...schema.nodeAttributes[node.tag as IconTag], ...schema.commonAttributes], icon.id + '.' + name + '.' + index, schema, brand),
      }));
      return [name, { style, nodes }];
    }));
    const defaultVariant = icon.defaultVariant ?? ('outline' in variants ? 'outline' : 'mark' in variants ? 'mark' : Object.keys(variants)[0]);
    return {
      id: icon.id, source, category: icon.category, labels: sortedRecord(icon.labels),
      ...(icon.phase ? { phase: icon.phase } : {}),
      viewBox: [...icon.viewBox] as [number,number,number,number],
      rtl: icon.rtl, status: icon.status, defaultVariant,
      provenance: stableValue(icon.provenance) as NormalizedIcon['provenance'],
      variants,
    };
  });
  const aliases = sortedRecord(validated.aliases);
  const roles = sortedRecord(validated.roles);
  const semanticSource = { schema: validated.schema, catalogVersion: validated.catalogVersion, icons, aliases, roles, brandProfiles: [...validated.brandProfiles].sort((a,b) => a.path.localeCompare(b.path, 'en')).map(profile => ({path:profile.path,value:stableValue(profile.value)})) };
  const sourceHash = sha256(stableJSON(semanticSource));
  const contentHash = sha256(stableJSON({ schemaVersion: schema.schemaVersion, catalogVersion: validated.catalogVersion, generatorVersion: schema.generatorVersion, icons, aliases, roles }));
  return { schemaVersion: schema.schemaVersion, catalogVersion: validated.catalogVersion, generatorVersion: schema.generatorVersion, sourceHash, contentHash, icons, aliases, roles };
}
