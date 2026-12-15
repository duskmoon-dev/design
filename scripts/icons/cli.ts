#!/usr/bin/env bun
import { resolve } from 'node:path';
import { buildRepository } from './build';
import { loadRepository } from './load';
import { validateRepository } from './validate';
import { normalizeRepository } from './normalize';
import { checkOutputs, writeOutputs } from './output';

export function main(args: readonly string[] = process.argv.slice(2)): void {
  const command = args[0];
  const rootFlag = args.indexOf('--root');
  if (rootFlag >= 0 && !args[rootFlag+1]) throw new Error('--root requires a path');
  const root = resolve(rootFlag >= 0 ? args[rootFlag+1] : process.cwd());
  if (!['generate','validate','check'].includes(command)) throw new Error('Usage: bun run scripts/icons/cli.ts <generate|validate|check> [--root PATH]');
  if (command === 'validate') {
    const bundle = normalizeRepository(validateRepository(loadRepository(root)));
    console.log('Validated ' + bundle.icons.length + ' icon definitions, ' + Object.keys(bundle.aliases).length + ' aliases and ' + Object.keys(bundle.roles).length + ' roles.');
    return;
  }
  const {bundle,files} = buildRepository(root);
  if (command === 'generate') {
    writeOutputs(root,files);
    console.log('Generated ' + Object.keys(files).length + ' files for ' + bundle.icons.length + ' original icon definitions. Content SHA256: ' + bundle.contentHash);
    return;
  }
  const issues = checkOutputs(root,files);
  if (issues.length) {
    for (const issue of issues.slice(0,25)) console.error(issue.kind + ': ' + issue.path);
    if (issues.length > 25) console.error('... ' + (issues.length-25) + ' more differences.');
    throw new Error('Icon outputs are stale, unexpected or untracked (' + issues.length + ' issues). Generate and stage the intended artifacts.');
  }
  console.log('Icon output bytes, managed file set and tracked additions are current (' + Object.keys(files).length + ' files).');
}
if (import.meta.main) {
  try { main(); }
  catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode=1; }
}
