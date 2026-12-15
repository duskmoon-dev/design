import { afterEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parse, stringify } from 'yaml';
import { buildOutputs } from './emit';
import { loadRepository } from './load';
import { validateRepository } from './validate';
import { normalizeRepository } from './normalize';
import { checkOutputs, writeOutputs } from './output';
import { buildRepository } from './build';
import { sha256 } from './util';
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
      outline:{nodes:[{tag:'line',attrs:{x1:5,y1:12,x2:19,y2:12}}]},
      solid:{nodes:[{tag:'rect',attrs:{x:5,y:5,width:14,height:14,rx:2}}]},
    },
  };
}
function loaded(): any {
  return {
    schema:{path:'icons/schema.yaml',value:structuredClone(schema)},
    catalog:{path:'icons/catalog.yaml',value:{schemaVersion:1,catalogVersion:'0.1.0-test',canonicalCount:1,icons:[{id:'ui:sample',phase:'P0',source:'icons/ui/test/sample.yaml',variants:['outline','solid']}]}},
    definitions:[{path:'icons/ui/test/sample.yaml',value:source()}],
    roles:{path:'icons/roles.yaml',value:{schemaVersion:1,roles:[{role:'action.sample',target:'ui:sample',variant:'outline',direction:'mirror'}]}},
    migrations:[{path:'icons/migrations/legacy.yaml',value:{schemaVersion:1,family:'legacy',aliases:[{name:'sample-mark',target:'ui:sample',variant:'solid'}]}}],
    brandProfiles:[],
  };
}
function outputs(data = loaded()) {
  return buildOutputs(normalizeRepository(validateRepository(data as LoadedRepository)));
}
function fixture(root: string, data = loaded()): void {
  const docs = [data.schema,data.catalog,...data.definitions,...data.migrations,...data.brandProfiles,...(data.roles?[data.roles]:[])];
  for (const document of docs) {
    const file=join(root,document.path);
    mkdirSync(join(file,'..'),{recursive:true});
    writeFileSync(file,stringify(document.value));
  }
}
function changeNode(data: any, node: unknown): void { data.definitions[0].value.variants.outline.nodes=[node]; }

describe('source validation', () => {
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
    expect(()=>outputs(data)).toThrow('planned');
    data.definitions[0].value.status='draft';delete data.definitions[0].value.provenance;
    expect(()=>outputs(data)).toThrow('provenance');
  });
  test('rejects duplicate ids, mismatched catalog sources and variant omissions', () => {
    const data=loaded();data.definitions.push(structuredClone(data.definitions[0]));
    expect(()=>outputs(data)).toThrow('duplicate icon id');
    data.definitions.pop();data.catalog.value.icons[0].source='icons/ui/other.yaml';
    expect(()=>outputs(data)).toThrow('source mismatch');
    data.catalog.value.icons[0].source='icons/ui/test/sample.yaml';data.catalog.value.icons[0].variants=['outline'];
    expect(()=>outputs(data)).toThrow('variants must match');
  });
  test('rejects uncatalogued and undrawn catalog entries', () => {
    const data=loaded();data.catalog.value.icons=[];
    expect(()=>outputs(data)).toThrow('uncatalogued');
    data.catalog.value.icons=[{id:'ui:missing',source:'icons/ui/test/missing.yaml',variants:['outline']}];
    expect(()=>outputs(data)).toThrow('missing artwork');
  });
  test('rejects aliases to aliases, missing variants, duplicates and unresolved contexts', () => {
    const data=loaded();data.migrations[0].value.aliases[0].target='legacy:other';
    expect(()=>outputs(data)).toThrow('canonical');
    data.migrations[0].value.aliases[0].target='ui:sample';data.migrations[0].value.aliases[0].variant='missing';
    expect(()=>outputs(data)).toThrow('unknown variant');
    data.migrations[0].value.aliases[0].variant='outline';data.migrations[0].value.aliases.push({...data.migrations[0].value.aliases[0]});
    expect(()=>outputs(data)).toThrow('duplicate alias');
    data.migrations[0].value.aliases.pop();data.roles.value.roles[0].direction='callsite-reviewed';
    expect(()=>outputs(data)).toThrow('direction');
  });
  test('does not accept unscoped helper alias families', () => {
    const data=loaded();data.migrations[0].value.family='inline-helper';
    expect(()=>outputs(data)).toThrow('unscoped');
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
    test('rejects '+name,()=>{const data=loaded();changeNode(data,node);expect(()=>outputs(data)).toThrow();});
  }
  test('preserves off and explicit state identities instead of stripping suffixes', () => {
    const files=outputs();
    const registry=JSON.parse(files['json/registry.json']);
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

describe('deterministic outputs and actual consumers', () => {
  test('source record and alias order changes do not change bytes', () => {
    const first=loaded();
    first.definitions.push({path:'icons/ui/test/second.yaml',value:source('second')});
    first.catalog.value.icons.push({id:'ui:second',phase:'P0',source:'icons/ui/test/second.yaml',variants:['outline','solid']});
    first.catalog.value.canonicalCount=2;
    const second=structuredClone(first);
    second.definitions.reverse();second.catalog.value.icons.reverse();
    const node=second.definitions[1].value.variants.outline.nodes[0];
    node.attrs={y2:12,x2:19,y1:12,x1:5};
    expect(outputs(first)).toEqual(outputs(second));
  });
  test('generates normalized numbers and all output targets from the same viewBox/variants', () => {
    const data=loaded();changeNode(data,{tag:'path',attrs:{d:'M5,12L19.0000 12'}});
    const files=outputs(data);
    expect(files['svg/ui/sample.svg']).toContain('d="M 5 12 L 19 12"');
    const manifest=JSON.parse(files['manifest.json']);
    expect(manifest.icons[0].viewBox).toEqual([0,0,24,24]);
    expect(manifest.icons[0].variants).toEqual(['outline','solid']);
    for (const [path,hash] of Object.entries(manifest.files as Record<string,string>)) expect(sha256(files[path])).toBe(hash);
    for (const path of ['ts/ui/sample.ts','js/ui/sample.js','elixir/icons.ex','dart/ui/sample.dart','rust/ui/sample.rs','css/icons.css']) expect(files[path]).toBeTruthy();
    expect(files['ts/index.ts']).not.toContain('registry');
    expect(files['ts/ui/sample.ts']).not.toContain('registry');
  });
  test('native Node imports a single ESM icon and resolves explicit aliases without loading the geometry registry', () => {
    const root=fresh();writeFileSync(join(root,'package.json'),'{"type":"module"}\n');
    const files=outputs();writeOutputs(root,files);
    const script=[
      'import assert from "node:assert/strict";',
      'import icon from '+JSON.stringify(pathToFileURL(join(root,'generated/icons/js/ui/sample.js')).href)+';',
      'import {resolveIconReference} from '+JSON.stringify(pathToFileURL(join(root,'generated/icons/js/index.js')).href)+';',
      'assert.equal(icon.id,"ui:sample");',
      'assert.equal(icon.variants.outline.style.stroke,"currentColor");',
      'assert.equal(resolveIconReference("legacy:sample-mark").variant,"solid");',
      'assert.equal(resolveIconReference("role:action.sample").direction,"mirror");',
      'assert.equal(resolveIconReference("unknown"),undefined);',
      'assert.equal(resolveIconReference("ui:sample","missing"),undefined);',
      'assert.equal(resolveIconReference("__proto__"),undefined);',
      'console.log("ok");',
    ].join('\n');
    const result=spawnSync('node',['--input-type=module','--eval',script],{encoding:'utf8'});
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('ok');
  });
  test('Bun consumes generated TypeScript and the opt-in registry', async () => {
    const root=fresh();writeOutputs(root,outputs());
    const data=await import(pathToFileURL(join(root,'generated/icons/ts/registry.ts')).href);
    expect(data.icons['ui:sample'].defaultVariant).toBe('outline');
    expect(data.resolveIconReference('sample','solid').variant).toBe('solid');
  });
});

describe('managed output lifecycle', () => {
  test('writes, checks and regenerates byte-identically', () => {
    const root=fresh(),files=outputs();
    writeOutputs(root,files);
    expect(checkOutputs(root,files)).toEqual([]);
    const before=readFileSync(join(root,'generated/icons/manifest.json'),'utf8');
    writeOutputs(root,files);
    expect(readFileSync(join(root,'generated/icons/manifest.json'),'utf8')).toBe(before);
    expect(checkOutputs(root,files)).toEqual([]);
  });
  test('detects edited, deleted and unexpected outputs instead of relying only on git diff', () => {
    const root=fresh(),files=outputs();writeOutputs(root,files);
    writeFileSync(join(root,'generated/icons/svg/ui/sample.svg'),'edited');
    rmSync(join(root,'generated/icons/js/ui/sample.js'));
    writeFileSync(join(root,'generated/icons/manual.txt'),'preserve this');
    const kinds=checkOutputs(root,files).map(issue=>issue.kind);
    expect(kinds).toContain('changed');expect(kinds).toContain('missing');expect(kinds).toContain('unexpected');
    writeOutputs(root,files);
    expect(readFileSync(join(root,'generated/icons/manual.txt'),'utf8')).toBe('preserve this');
  });
  test('removes only old manifest managed files and preserves handmade siblings', () => {
    const root=fresh(),data=loaded(),old=outputs(data);
    writeOutputs(root,old);writeFileSync(join(root,'generated/icons/handmade.txt'),'keep');
    delete data.definitions[0].value.variants.solid;
    data.catalog.value.icons[0].variants=['outline'];data.migrations[0].value.aliases[0].variant='outline';
    const next=outputs(data);
    expect(checkOutputs(root,next).some(issue=>issue.kind==='obsolete')).toBe(true);
    writeOutputs(root,next);
    expect(existsSync(join(root,'generated/icons/svg/ui/sample.solid.svg'))).toBe(false);
    expect(readFileSync(join(root,'generated/icons/handmade.txt'),'utf8')).toBe('keep');
  });
  test('refuses to remove a modified stale file before mutating anything', () => {
    const root=fresh(),data=loaded(),old=outputs(data);writeOutputs(root,old);
    writeFileSync(join(root,'generated/icons/svg/ui/sample.solid.svg'),'hand-edited');
    delete data.definitions[0].value.variants.solid;data.catalog.value.icons[0].variants=['outline'];data.migrations[0].value.aliases[0].variant='outline';
    expect(()=>writeOutputs(root,outputs(data))).toThrow('Refusing to delete');
    expect(readFileSync(join(root,'generated/icons/manifest.json'),'utf8')).toBe(old['manifest.json']);
    expect(readFileSync(join(root,'generated/icons/svg/ui/sample.solid.svg'),'utf8')).toBe('hand-edited');
  });
  test('refuses unmanaged collisions and previous-manifest traversal', () => {
    const root=fresh();mkdirSync(join(root,'generated/icons/ts'),{recursive:true});
    writeFileSync(join(root,'generated/icons/ts/types.ts'),'hand-written');
    expect(()=>writeOutputs(root,outputs())).toThrow('unmanaged');
    rmSync(join(root,'generated/icons/ts/types.ts'));
    writeFileSync(join(root,'generated/icons/manifest.json'),JSON.stringify({managedPaths:['../outside.txt'],files:{'../outside.txt':'0'.repeat(64)}}));
    expect(()=>writeOutputs(root,outputs())).toThrow('managed output path');
  });
  test('finds new untracked outputs in a repository even when their bytes are correct', () => {
    const root=fresh(),files=outputs();spawnSync('git',['init','--quiet',root]);
    writeOutputs(root,files);
    expect(checkOutputs(root,files).some(issue=>issue.kind==='untracked')).toBe(true);
    const stage=spawnSync('git',['-C',root,'add','generated/icons'],{encoding:'utf8'});
    expect(stage.status).toBe(0);
    expect(checkOutputs(root,files)).toEqual([]);
  });
  test('does not hide missing index membership behind gitignore', () => {
    const root=fresh(),files=outputs();spawnSync('git',['init','--quiet',root]);
    writeFileSync(join(root,'.gitignore'),'generated/\n');
    writeOutputs(root,files);
    expect(checkOutputs(root,files).filter(issue=>issue.kind==='untracked')).toHaveLength(Object.keys(files).length);
  });
  test('invalid sources cannot overwrite existing output', () => {
    const root=fresh(),data=loaded();fixture(root,data);
    const valid=buildRepository(root);writeOutputs(root,valid.files);
    writeFileSync(join(root,'icons/ui/test/sample.yaml'),'id: ui:sample\nvariants: {}\n');
    expect(()=>buildRepository(root)).toThrow();
    expect(readFileSync(join(root,'generated/icons/manifest.json'),'utf8')).toBe(valid.files['manifest.json']);
  });
});
