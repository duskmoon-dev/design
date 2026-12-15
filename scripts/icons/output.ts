import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import type { OutputFiles } from './types';
import { assertRelativePath, isRecord, sha256 } from './util';

type PreviousManifest = Readonly<{ managedPaths: readonly string[]; files: Readonly<Record<string,string>> }>;
export type OutputIssue = Readonly<{ kind: 'missing' | 'changed' | 'obsolete' | 'unexpected' | 'untracked'; path: string }>;
function assertSafeDestination(outputRoot: string, path: string): void {
  assertRelativePath(path);
  const root = resolve(outputRoot);
  if (existsSync(root) && lstatSync(root).isSymbolicLink()) throw new Error('Generated output root cannot be a symlink');
  let cursor = root;
  for (const part of path.split('/')) {
    cursor = join(cursor,part);
    if (existsSync(cursor) && lstatSync(cursor).isSymbolicLink()) throw new Error('Generated output contains a symlink: ' + path);
  }
}
function readPrevious(outputRoot: string): PreviousManifest {
  const path = join(outputRoot,'manifest.json');
  if (!existsSync(path)) return {managedPaths:[],files:{}};
  assertSafeDestination(outputRoot,'manifest.json');
  const value: unknown = JSON.parse(readFileSync(path,'utf8'));
  if (!isRecord(value) || !Array.isArray(value.managedPaths) || !isRecord(value.files)) throw new Error('Invalid previous generated icon manifest');
  const managed = value.managedPaths;
  const hashes = value.files;
  if (!managed.every(item => typeof item === 'string') || new Set(managed).size !== managed.length) throw new Error('Invalid previous managedPaths');
  for (const item of managed) assertRelativePath(item);
  for (const [file,hash] of Object.entries(hashes)) {
    assertRelativePath(file);
    if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash) || !managed.includes(file)) throw new Error('Invalid previous file hash: ' + file);
  }
  if (managed.some(file => file !== 'manifest.json' && !Object.hasOwn(hashes,file))) throw new Error('Previous manifest lists a managed file without a hash');
  return {managedPaths:managed as string[],files:hashes as Record<string,string>};
}
function allFiles(directory: string, prefix = ''): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory).sort().flatMap(name => {
    const path = join(directory,name);
    const item = prefix ? prefix + '/' + name : name;
    const info = lstatSync(path);
    if (info.isSymbolicLink()) throw new Error('Generated output contains a symlink: ' + item);
    if (info.isDirectory()) return allFiles(path,item);
    if (!info.isFile()) throw new Error('Generated output contains a non-file: ' + item);
    return [item];
  });
}
export function writeOutputs(root: string, files: OutputFiles): void {
  const outputRoot = join(resolve(root),'generated/icons');
  const previous = readPrevious(outputRoot);
  const previousSet = new Set(previous.managedPaths);
  const names = Object.keys(files).sort();
  const expected = new Set(names);
  const stale = previous.managedPaths.filter(path => !expected.has(path));
  for (const name of names) {
    assertSafeDestination(outputRoot,name);
    const destination = join(outputRoot,name);
    if (existsSync(destination)) {
      if (!lstatSync(destination).isFile()) throw new Error('Refusing to overwrite a non-file: ' + name);
      if (!previousSet.has(name)) throw new Error('Refusing to overwrite an unmanaged file: ' + name);
    }
  }
  for (const name of stale) {
    assertSafeDestination(outputRoot,name);
    const destination = join(outputRoot,name);
    if (existsSync(destination) && (!lstatSync(destination).isFile() || sha256(readFileSync(destination,'utf8')) !== previous.files[name])) {
      throw new Error('Refusing to delete a modified or non-file stale output: ' + name);
    }
  }
  mkdirSync(dirname(outputRoot),{recursive:true});
  const stage = mkdtempSync(join(dirname(outputRoot),'.icons-stage-'));
  try {
    for (const name of names) {
      const path = join(stage,name);
      mkdirSync(dirname(path),{recursive:true});
      writeFileSync(path,files[name],'utf8');
    }
    // All validation and collision checks precede mutation. Each file is replaced
    // atomically; manifest.json is the final commit marker for the whole set.
    for (const name of names.filter(name => name !== 'manifest.json')) {
      const destination = join(outputRoot,name);
      mkdirSync(dirname(destination),{recursive:true});
      renameSync(join(stage,name),destination);
    }
    for (const name of stale) {
      const destination = join(outputRoot,name);
      if (existsSync(destination)) unlinkSync(destination);
    }
    if (expected.has('manifest.json')) renameSync(join(stage,'manifest.json'),join(outputRoot,'manifest.json'));
  } finally {
    rmSync(stage,{recursive:true,force:true});
  }
}
export function checkOutputs(root: string, files: OutputFiles, options: {checkGit?: boolean} = {}): readonly OutputIssue[] {
  const repositoryRoot = resolve(root);
  const outputRoot = join(repositoryRoot,'generated/icons');
  const previous = readPrevious(outputRoot);
  const previousSet = new Set(previous.managedPaths);
  const expected = new Set(Object.keys(files));
  const issues: OutputIssue[] = [];
  for (const name of [...expected].sort()) {
    assertSafeDestination(outputRoot,name);
    const path = join(outputRoot,name);
    if (!existsSync(path)) issues.push({kind:'missing',path:name});
    else if (!lstatSync(path).isFile() || readFileSync(path,'utf8') !== files[name]) issues.push({kind:'changed',path:name});
  }
  for (const name of allFiles(outputRoot)) {
    if (!expected.has(name)) issues.push({kind:previousSet.has(name)?'obsolete':'unexpected',path:name});
  }
  if (options.checkGit !== false) {
    const gitRoot = spawnSync('git',['-C',repositoryRoot,'rev-parse','--show-toplevel'],{encoding:'utf8'});
    if (gitRoot.status === 0 && resolve(gitRoot.stdout.trim()) === repositoryRoot) {
      const tracked = spawnSync('git',['-C',repositoryRoot,'ls-files','-z','--','generated/icons'],{encoding:'utf8'});
      if (tracked.status !== 0) throw new Error('Unable to check generated files in git');
      const trackedPaths = new Set(tracked.stdout.split('\0').filter(Boolean).map(path => relative(outputRoot,join(repositoryRoot,path)).split('\\').join('/')));
      // Compare index membership directly: an accidentally ignored generated file
      // is still absent from a checkout and must not make a repository check pass.
      for (const path of allFiles(outputRoot)) if (!trackedPaths.has(path)) issues.push({kind:'untracked',path});
    }
  }
  return issues.sort((a,b) => (a.path + a.kind).localeCompare(b.path + b.kind,'en'));
}
