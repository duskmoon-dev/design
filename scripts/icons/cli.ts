#!/usr/bin/env bun
import { readCatalog } from './build';

const { icons, aliases, roles, contentHash } = readCatalog(process.cwd());
const variants = icons.reduce((n, icon) => n + Object.keys(icon.variants).length, 0);
console.log(`Validated ${icons.length} definitions, ${variants} SVG originals, ${Object.keys(aliases).length} aliases and ${Object.keys(roles).length} roles.`);
console.log('Catalog SHA-256: ' + contentHash);
