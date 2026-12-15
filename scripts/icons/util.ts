import { createHash } from 'node:crypto';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function requireRecord(value: unknown, context: string): asserts value is Record<string, unknown> {
  if (!isRecord(value)) throw new Error(context + ': expected an object');
}
export function requireString(value: unknown, context: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(context + ': expected a non-empty string');
}
export function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (isRecord(value)) return Object.fromEntries(Object.keys(value).sort().map(key => [key, stableValue(value[key])]));
  return value;
}
export function stableJSON(value: unknown, pretty = false): string {
  return JSON.stringify(stableValue(value), null, pretty ? 2 : undefined);
}
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
export function sortedRecord<T>(value: Readonly<Record<string, T>>): Record<string, T> {
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
}
export function numberText(value: number, precision = 4): string {
  if (!Number.isFinite(value)) throw new Error('Non-finite SVG number');
  const normalized = Number(value.toFixed(precision));
  return Object.is(normalized, -0) ? '0' : String(normalized);
}
export function xmlEscape(value: string | number): string {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&apos;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
export function assertRelativePath(path: string): void {
  if (!path || path.startsWith('/') || path.includes('\\') || path.split('/').some(part => !part || part === '..' || part === '.') || path.includes('\0')) {
    throw new Error('Invalid managed output path: ' + path);
  }
}
export function identifier(value: string): string {
  return value.replace(/[^a-zA-Z0-9]+(.)?/g, (_, next: string | undefined) => next ? next.toUpperCase() : '');
}
export function snakeName(value: string): string {
  return value.replaceAll('-', '_');
}
