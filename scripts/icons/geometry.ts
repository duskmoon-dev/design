import type { AttributeValue, Attributes, IconNode, IconSchema } from './types';
import { numberText } from './util';

const numericPattern = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const pathTokenPattern = /[MmLlHhVvCcSsQqTtAaZz]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
const pathArguments: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const presentationEnums: Record<string, readonly string[]> = {
  'stroke-linecap': ['butt', 'round', 'square'],
  'stroke-linejoin': ['miter', 'round', 'bevel'],
  'fill-rule': ['nonzero', 'evenodd'],
};
const numericAttributes = new Set(['x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','width','height','stroke-width','stroke-miterlimit','stroke-dashoffset','opacity','fill-opacity','stroke-opacity']);
const nonNegativeAttributes = new Set(['r','rx','ry','width','height','stroke-width']);
const opacityAttributes = new Set(['opacity','fill-opacity','stroke-opacity']);

export function numericValue(value: unknown, context: string): number {
  if (typeof value === 'string' && !numericPattern.test(value)) throw new Error(context + ': invalid numeric value');
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error(context + ': expected an SVG number');
  const number = Number(value);
  if (!Number.isFinite(number) || Math.abs(number) > 1000000) throw new Error(context + ': non-finite or out-of-range number');
  return number;
}
export function numberList(value: unknown, context: string): number[] {
  if (typeof value !== 'string' || !value.trim()) throw new Error(context + ': expected an SVG number list');
  const tokens = value.trim().split(/[\s,]+/);
  return tokens.map(token => numericValue(token, context));
}
export function parsePath(value: unknown, context: string, precision: number): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(context + ': empty path');
  const tokens: string[] = [];
  let end = 0;
  for (const match of value.matchAll(pathTokenPattern)) {
    if (!/^[\s,]*$/.test(value.slice(end, match.index))) throw new Error(context + ': unsupported path token');
    tokens.push(match[0]);
    end = (match.index ?? 0) + match[0].length;
  }
  if (!/^[\s,]*$/.test(value.slice(end)) || !tokens.length || !/^[Mm]$/.test(tokens[0])) throw new Error(context + ': path must start with M and contain valid commands');
  let index = 0;
  let drawing = false;
  const normalized: string[] = [];
  while (index < tokens.length) {
    const command = tokens[index++];
    if (!/^[a-z]$/i.test(command)) throw new Error(context + ': missing path command');
    const upper = command.toUpperCase();
    const count = pathArguments[upper];
    normalized.push(command);
    if (count === 0) continue;
    const values: number[] = [];
    while (index < tokens.length && !/^[a-z]$/i.test(tokens[index])) values.push(numericValue(tokens[index++], context));
    if (!values.length || values.length % count !== 0) throw new Error(context + ': wrong argument count for ' + command);
    if (upper === 'A') {
      for (let i = 0; i < values.length; i += 7) {
        if (values[i] < 0 || values[i + 1] < 0 || ![0,1].includes(values[i+3]) || ![0,1].includes(values[i+4])) {
          throw new Error(context + ': invalid arc radii or flags');
        }
      }
    }
    if (upper !== 'M' || values.length > 2) drawing = true;
    normalized.push(...values.map(number => numberText(number, precision)));
  }
  if (!drawing) throw new Error(context + ': path has no drawing segment');
  return normalized.join(' ');
}
export function normalizeAttribute(name: string, value: AttributeValue, context: string, schema: IconSchema, isBrand: boolean): AttributeValue {
  if (numericAttributes.has(name)) {
    const number = numericValue(value, context);
    if (nonNegativeAttributes.has(name) && number < 0) throw new Error(context + ': negative dimension');
    if (opacityAttributes.has(name) && (number < 0 || number > 1)) throw new Error(context + ': opacity must be in [0,1]');
    if (name === 'stroke-miterlimit' && number < 1) throw new Error(context + ': miter limit must be at least 1');
    return Number(numberText(number, schema.numericPrecision));
  }
  if (name === 'd') return parsePath(value, context, schema.numericPrecision);
  if (name === 'points' || name === 'stroke-dasharray') {
    if (name === 'stroke-dasharray' && value === 'none') return 'none';
    const numbers = numberList(value, context);
    if (name === 'stroke-dasharray' && (numbers.some(number => number < 0) || numbers.every(number => number === 0))) throw new Error(context + ': invalid dash array');
    return numbers.map(number => numberText(number, schema.numericPrecision)).join(' ');
  }
  if (name === 'fill' || name === 'stroke') {
    if (typeof value !== 'string' || !(['none','currentColor'].includes(value) || (isBrand && /^#[0-9a-fA-F]{3,8}$/.test(value) && [4,5,7,9].includes(value.length)))) {
      throw new Error(context + ': paint must be none/currentColor (or a brand hex color)');
    }
    return value.startsWith('#') ? value.toLowerCase() : value;
  }
  if (presentationEnums[name]) {
    if (typeof value !== 'string' || !presentationEnums[name].includes(value)) throw new Error(context + ': unsupported value');
    return value;
  }
  throw new Error(context + ': unsupported attribute');
}
export function normalizeAttributes(attrs: Attributes, allowed: readonly string[], context: string, schema: IconSchema, isBrand: boolean): Attributes {
  return Object.fromEntries(Object.keys(attrs).sort().map(name => {
    if (!allowed.includes(name)) throw new Error(context + '.' + name + ': attribute is not permitted');
    if (typeof attrs[name] !== 'string' && typeof attrs[name] !== 'number') throw new Error(context + '.' + name + ': attribute must be string or number');
    return [name, normalizeAttribute(name, attrs[name], context + '.' + name, schema, isBrand)];
  }));
}
export function checkNodeGeometry(node: IconNode, context: string): void {
  const attrs = node.attrs;
  const requireAttrs = (names: readonly string[]) => names.forEach(name => { if (!(name in attrs)) throw new Error(context + ': missing ' + name); });
  const n = (name: string, fallback = 0) => name in attrs ? Number(attrs[name]) : fallback;
  if (node.tag === 'path') requireAttrs(['d']);
  if (node.tag === 'line') {
    requireAttrs(['x1','y1','x2','y2']);
    if (n('x1') === n('x2') && n('y1') === n('y2')) throw new Error(context + ': zero-length line');
  }
  if (node.tag === 'rect') {
    requireAttrs(['width','height']);
    if (n('width') <= 0 || n('height') <= 0) throw new Error(context + ': empty rectangle');
  }
  if (node.tag === 'circle') {
    requireAttrs(['r']);
    if (n('r') <= 0) throw new Error(context + ': empty circle');
  }
  if (node.tag === 'ellipse') {
    requireAttrs(['rx','ry']);
    if (n('rx') <= 0 || n('ry') <= 0) throw new Error(context + ': empty ellipse');
  }
  if (node.tag === 'polygon' || node.tag === 'polyline') {
    requireAttrs(['points']);
    const points = numberList(attrs.points, context + '.points');
    const minimum = node.tag === 'polygon' ? 6 : 4;
    if (points.length < minimum || points.length % 2 !== 0) throw new Error(context + ': invalid point count');
    const pairs = new Set(Array.from({ length: points.length / 2 }, (_, index) => points[index*2] + ',' + points[index*2+1]));
    if (pairs.size < minimum / 2) throw new Error(context + ': degenerate points');
  }
}
