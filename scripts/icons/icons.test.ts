import { afterEach, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse, stringify } from 'yaml';
import { readCatalog, readSources } from './build';
import { buildIconPages } from '../build-icons-pages';
import { loadRepository } from './load';
import { validateRepository } from './validate';
import { normalizeRepository } from './normalize';
import type { LoadedRepository } from './types';

const schema = parse(readFileSync(join(import.meta.dir,'../../icons/schema.yaml'),'utf8'));
const temporary: string[] = [];
afterEach(() => { for (const root of temporary.splice(0)) rmSync(root,{recursive:true,force:true}); });

function fresh(): string {
  const root = mkdtempSync(join(tmpdir(),'duskmoon-icons-test-'));
  temporary.push(root);
  return root;
}
function source(name = 'sample') {
  return {
    schemaVersion:1,id:'ui:'+name,category:'test',phase:'P0',rtl:'none',status:'draft',
    viewBox:[0,0,24,24],labels:{en:name,'zh-CN':'测试'},
    provenance:{author:'Duskmoon test','method':'Independent elementary geometry','brief':'A test marker built from a line and a square.'},
    variants:{
      outline:{style:{stroke:'currentColor',fill:'none'},nodes:[{tag:'line',attrs:{x1:5,y1:12,x2:19,y2:12}}]},
      solid:{style:{stroke:'none',fill:'currentColor'},nodes:[{tag:'rect',attrs:{x:5,y:5,width:14,height:14,rx:2}}]},
    },
  };
}
function loaded(): any {
  return {
    schema:{path:'icons/schema.yaml',value:structuredClone(schema)},
    catalog:{path:'icons/catalog.yaml',value:{
      schemaVersion:1,catalogVersion:'0.1.0-test',canonicalCount:1,
      uiArtworkLicense:{spdx:'CC-BY-NC-ND-4.0',url:'https://creativecommons.org/licenses/by-nc-nd/4.0/',credit:'Duskmoon test',source:'https://example.org/icons'},
      icons:[{id:'ui:sample',phase:'P0',source:'icons/ui/test/sample.yaml',variants:['outline','solid']}],
    }},
    definitions:[{path:'icons/ui/test/sample.yaml',value:source()}],
    roles:{path:'icons/roles.yaml',value:{schemaVersion:1,roles:[{role:'action.sample',target:'ui:sample',variant:'outline',direction:'mirror'}]}},
    migrations:[{path:'icons/migrations/legacy.yaml',value:{schemaVersion:1,family:'legacy',aliases:[{name:'sample-mark',target:'ui:sample',variant:'solid'}]}}],
    brandProfiles:[],
  };
}
function normalize(data = loaded()) {
  return normalizeRepository(validateRepository(data as LoadedRepository));
}
const sample = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="5" x2="19" y1="12" y2="12"/></svg>';
function fixture(root: string, data = loaded()): void {
  const docs = [data.schema,data.catalog,...data.definitions,...data.migrations,...data.brandProfiles,...(data.roles?[data.roles]:[])];
  for (const document of docs) {
    const file=join(root,document.path);
    mkdirSync(join(file,'..'),{recursive:true});
    if (document.path === 'icons/ui/test/sample.yaml') {
      const { viewBox, variants, ...metadata } = document.value;
      writeFileSync(file, stringify({ ...metadata, variants: { outline:'sample.outline.svg', solid:'sample.solid.svg' } }));
      writeFileSync(join(root, 'icons/ui/test/sample.outline.svg'), sample);
      writeFileSync(join(root, 'icons/ui/test/sample.solid.svg'), sample.replace('<line x1="5" x2="19" y1="12" y2="12"/>','<rect width="12" height="12"/>'));
    } else writeFileSync(file,stringify(document.value));
  }
}
function changeNode(data: any, node: unknown): void { data.definitions[0].value.variants.outline.nodes=[node]; }

describe('source validation', () => {
  test('records artwork credit in the source hash and rejects mismatched license links', () => {
    const data = loaded();
    const original = normalize(data);
    data.catalog.value.uiArtworkLicense.credit = 'New credit';
    const updated = normalize(data);
    expect(updated.sourceHash).not.toBe(original.sourceHash);
    expect(updated.contentHash).toBe(original.contentHash);
    data.catalog.value.uiArtworkLicense.url = 'https://creativecommons.org/licenses/by/4.0/';
    expect(() => normalize(data)).toThrow('CC BY-NC-ND 4.0');
  });
  test('validates independent geometry and keeps UI and brand defaults distinct', () => {
    const data=loaded();
    const brand={...source('symbol'),id:'brand:symbol',phase:'brand',viewBox:[0,0,2048,1024],defaultVariant:'mark',variants:{mark:{style:{fill:'#CC8800'},nodes:[{tag:'rect',attrs:{x:10,y:10,width:100,height:100}}]}}};
    data.definitions.push({path:'icons/brands/symbol/mark.yaml',value:brand});
    const bundle=normalizeRepository(validateRepository(data));
    const icon=bundle.icons.find(item=>item.id==='ui:sample')!;
    expect(icon.variants.outline.style.fill).toBe('none');
    expect(icon.variants.outline.style.stroke).toBe('currentColor');
    expect(icon.variants.solid.style.stroke).toBe('none');
    expect(bundle.icons.find(item=>item.id==='brand:symbol')!.variants.mark.style.fill).toBe('#cc8800');
  });
  test('rejects planned records and missing provenance', () => {
    const data=loaded();data.definitions[0].value.status='planned';
    expect(()=>normalize(data)).toThrow('planned');
    data.definitions[0].value.status='draft';delete data.definitions[0].value.provenance;
    expect(()=>normalize(data)).toThrow('provenance');
  });
  test('rejects duplicate ids, mismatched catalog sources and variant omissions', () => {
    const data=loaded();data.definitions.push(structuredClone(data.definitions[0]));
    expect(()=>normalize(data)).toThrow('duplicate icon id');
    data.definitions.pop();data.catalog.value.icons[0].source='icons/ui/other.yaml';
    expect(()=>normalize(data)).toThrow('source mismatch');
    data.catalog.value.icons[0].source='icons/ui/test/sample.yaml';data.catalog.value.icons[0].variants=['outline'];
    expect(()=>normalize(data)).toThrow('variants must match');
  });
  test('rejects uncatalogued and undrawn catalog entries', () => {
    const data=loaded();data.catalog.value.icons=[];
    expect(()=>normalize(data)).toThrow('uncatalogued');
    data.catalog.value.icons=[{id:'ui:missing',source:'icons/ui/test/missing.yaml',variants:['outline']}];
    expect(()=>normalize(data)).toThrow('missing artwork');
  });
  test('rejects aliases to aliases, missing variants, duplicates and unresolved contexts', () => {
    const data=loaded();data.migrations[0].value.aliases[0].target='legacy:other';
    expect(()=>normalize(data)).toThrow('canonical');
    data.migrations[0].value.aliases[0].target='ui:sample';data.migrations[0].value.aliases[0].variant='missing';
    expect(()=>normalize(data)).toThrow('unknown variant');
    data.migrations[0].value.aliases[0].variant='outline';data.migrations[0].value.aliases.push({...data.migrations[0].value.aliases[0]});
    expect(()=>normalize(data)).toThrow('duplicate alias');
    data.migrations[0].value.aliases.pop();data.roles.value.roles[0].direction='callsite-reviewed';
    expect(()=>normalize(data)).toThrow('direction');
  });
  test('does not accept unscoped helper alias families', () => {
    const data=loaded();data.migrations[0].value.family='inline-helper';
    expect(()=>normalize(data)).toThrow('unscoped');
  });
  for (const [name,node] of [
    ['script',{tag:'script',attrs:{}}],
    ['raw XML',{tag:'path',attrs:{d:'<path/>'}}],
    ['external reference',{tag:'circle',attrs:{r:5,fill:'url(https://example.invalid/a)'}}],
    ['event handler',{tag:'circle',attrs:{r:5,onclick:'doSomething()'}}],
    ['transform',{tag:'circle',attrs:{r:5,transform:'translate(1,1)'}}],
    ['style string',{tag:'circle',attrs:{r:5,style:'fill:red'}}],
    ['invalid number',{tag:'line',attrs:{x1:NaN,y1:0,x2:1,y2:1}}],
    ['infinite number',{tag:'circle',attrs:{r:'1e999'}}],
    ['negative radius',{tag:'circle',attrs:{r:-1}}],
    ['zero line',{tag:'line',attrs:{x1:1,y1:1,x2:1,y2:1}}],
    ['bad arc flag',{tag:'path',attrs:{d:'M 1 1 A 3 3 0 2 0 5 5'}}],
    ['missing path args',{tag:'path',attrs:{d:'M 1 1 L 3'}}],
    ['move only',{tag:'path',attrs:{d:'M 1 1 Z'}}],
    ['empty points',{tag:'polygon',attrs:{points:'1,1 1,1 1,1'}}],
  ] as const) {
    test('rejects '+name,()=>{const data=loaded();changeNode(data,node);expect(()=>normalize(data)).toThrow();});
  }
  test('preserves off and explicit state identities instead of stripping suffixes', () => {
    const registry=normalize();
    expect(registry.aliases['legacy:sample-mark'].variant).toBe('solid');
    expect(registry.aliases['legacy:sample']).toBeUndefined();
    expect(registry.roles['action.sample'].direction).toBe('mirror');
  });
  test('rejects YAML duplicate keys and aliases before generation', () => {
    const root=fresh();fixture(root);
    writeFileSync(join(root,'icons/roles.yaml'),'schemaVersion: 1\nschemaVersion: 1\nroles: []\n');
    expect(()=>loadRepository(root)).toThrow('unique');
    writeFileSync(join(root,'icons/roles.yaml'),'schemaVersion: 1\nroles: &items []\nother: *items\n');
    expect(()=>loadRepository(root)).toThrow('aliases');
  });
});

describe('original SVG files', () => {
  test('application icons resolve directly to distinct current-color outlines', () => {
    const { icons } = readCatalog(resolve(import.meta.dir, '../..'));
    const byId = new Map(icons.map(icon => [icon.id, icon]));
    const names = [
      'target', 'lightbulb',
      'agent-off', 'shield-alert', 'swap-horizontal',
      'folder-settings', 'folder-edit', 'folder-code', 'folder-warning',
      'git-branch-remove', 'chat-off', 'restart', 'form-input',
      'mail', 'mail-open', 'mail-stack', 'mail-add', 'mail-draft',
      'reply', 'reply-all', 'forward', 'address-book', 'user-search', 'phone', 'cloud-sync',
      'git-repository', 'git-pull-request', 'git-issue', 'git-submodule',
      'file-symlink', 'organization', 'import',
      'air-conditioner', 'snowflake', 'flame', 'humidity', 'fan',
      'bucket', 'folder-up',
      'ethernet', 'monitor-eye', 'process-tree', 'radar', 'folder-network', 'server-off',
      'database-off', 'database-clock', 'database-export', 'calendar-sync', 'account-token',
      'lock-alert', 'key-add', 'key-rotate', 'key-revoke', 'vpn',
      'server-add', 'shield-add', 'branch-add', 'file-edit',
      'rename', 'file-move', 'select-all', 'row-density', 'file-markdown', 'file-archive',
      'file-json', 'password-reset', 'shield-off', 'file-add', 'edit-off', 'git-fork',
      'broadcast', 'cookie', 'briefcase',
      'wallet', 'stethoscope', 'table-search',
    ];
    const drawings = new Set<string>();
    for (const name of names) {
      const id = 'ui:' + name;
      const icon = byId.get(id);
      expect(icon?.defaultVariant, id).toBe('outline');
      const { style, nodes } = icon!.variants.outline;
      expect(style.stroke, id).toBe('currentColor');
      const geometry = JSON.stringify(nodes);
      expect(drawings.has(geometry), id).toBe(false);
      drawings.add(geometry);
    }
  });

  test('app bar icons default to outline and offer distinct solid artwork', () => {
    const { icons } = readCatalog(resolve(import.meta.dir, '../..'));
    for (const id of ['ui:home', 'ui:settings', 'ui:bug']) {
      const icon = icons.find(item => item.id === id)!;
      expect(icon.defaultVariant, id).toBe('outline');
      const { outline, solid } = icon.variants;
      expect(outline.style.stroke, id).toBe('currentColor');
      expect(solid?.style.fill, id).toBe('currentColor');
      expect(solid.nodes, id).not.toEqual(outline.nodes);
    }
  });

  test('exposes every original to the gallery and both generators without writing output', () => {
    const root = resolve(import.meta.dir, '../..');
    const { catalog, paths } = readSources(root);
    const { spdx, credit, source, url } = catalog.uiArtworkLicense;
    const license = readFileSync(join(root, 'icons/ui/LICENSE.md'), 'utf8');
    for (const field of [spdx, credit, source, url]) expect(license).toContain(field);
    const seen = new Set<string>();
    for (const icon of catalog.icons) {
      for (const [name, variant] of Object.entries(icon.variants)) {
        const path = paths[icon.id][name];
        expect(seen.has(path)).toBe(false);
        expect(variant.svg).toBe(readFileSync(join(root, path), 'utf8'));
        if (icon.id.startsWith('ui:')) {
          expect(variant.svg).toContain('<!-- SPDX-License-Identifier: ' + spdx + ' -->');
          expect(variant.svg).toContain('<!-- ' + [credit, source, url].join(' | ') + ' -->');
        } else {
          expect(variant.svg).not.toContain(spdx);
          expect(variant.svg).not.toContain(url);
        }
        seen.add(path);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
    expect(existsSync(join(root, 'generated/icons'))).toBe(false);
  });

  test('an SVG edit updates the catalog, preview and download in one build', () => {
    const root = fresh();
    fixture(root);
    const first = readCatalog(root);
    expect(readCatalog(root)).toEqual(first);
    const updated = sample.replace('x1="5"', 'x1="7"');
    writeFileSync(join(root, 'icons/ui/test/sample.outline.svg'), updated);
    const second = readCatalog(root);
    expect(second.contentHash).not.toEqual(first.contentHash);
    expect(second.icons[0].variants.outline.nodes[0].attrs.x1).toBe(7);
    expect(second.icons[0].variants.solid).toEqual(first.icons[0].variants.solid);
    expect(existsSync(join(root, 'generated'))).toBe(false);

    // Only token colors and the gallery template are needed for Pages.
    mkdirSync(join(root, 'docs/icons'), { recursive: true });
    writeFileSync(join(root, 'docs/icons/index.html'), '__ICON_ATLAS_DATA__');
    mkdirSync(join(root, 'generated'));
    for (const theme of ['sunshine','moonlight','forest','ocean']) {
      cpSync(join(import.meta.dir, '../../generated', theme + '.json'), join(root, 'generated', theme + '.json'));
    }
    buildIconPages(root);
    const atlas = JSON.parse(readFileSync(join(root, '_site/icons/index.html'), 'utf8'));
    const variant = atlas.registry.icons['ui:sample'].variants.outline;
    expect(variant.source).toBe('icons/ui/test/sample.outline.svg');
    expect(variant.svg).toBe(updated);
    expect(variant.nodes[0].attrs.x1).toBe(7);
    expect(existsSync(join(root, 'generated/icons'))).toBe(false);
  });

  test('requires one sibling file per variant and a single viewBox', () => {
    const root = fresh();
    fixture(root);
    const base = join(root, 'icons/ui/test');
    const meta = join(base, 'sample.yaml');
    const original = readFileSync(meta,'utf8');
    for (const name of ['../different.svg', 'sample.solid.svg', 'missing.svg']) {
      writeFileSync(meta, original.replace('sample.outline.svg', name));
      expect(() => readCatalog(root)).toThrow();
    }
    writeFileSync(meta, original);
    writeFileSync(join(base, 'extra.svg'), sample);
    expect(() => readCatalog(root)).toThrow('Unreferenced');
    rmSync(join(base, 'extra.svg'));
    writeFileSync(join(base, 'sample.solid.svg'), sample.replace('24 24', '32 32'));
    expect(() => readCatalog(root)).toThrow('viewBox mismatch');
  });

  for (const [name, invalid] of Object.entries({
    'invalid XML': sample.slice(0,-6),
    'wrong namespace': sample.replace('2000/svg', '2000/other'),
    'duplicate attribute': sample.replace('x1="5"', 'x1="5" x1="6"'),
    'unsupported attribute': sample.replace('x1="5"', 'onclick="example"'),
    'nested group': sample.replace('<line', '<g><line').replace('</svg>', '</g></svg>'),
    'non-graphic node': sample.replace('<line', '<text'),
    'unexpected text': sample.replace('</svg>', 'example</svg>'),
    'document type': '<!DOCTYPE svg>' + sample,
    'processing instruction': '<?example test?>' + sample,
  })) {
    test('rejects ' + name, () => {
      const root = fresh();
      fixture(root);
      writeFileSync(join(root,'icons/ui/test/sample.outline.svg'), invalid);
      expect(() => readCatalog(root)).toThrow();
    });
  }
});
