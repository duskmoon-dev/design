export type AttributeValue = string | number;
export type Attributes = Readonly<Record<string, AttributeValue>>;
export type IconTag = 'path' | 'line' | 'rect' | 'circle' | 'ellipse' | 'polyline' | 'polygon';
export type IconNode = Readonly<{ tag: IconTag; attrs: Attributes }>;
export type IconVariantSource = Readonly<{ nodes: readonly IconNode[]; style?: Attributes }>;
export type IconSource = Readonly<{
  schemaVersion: 1;
  id: string;
  category: string;
  labels: Readonly<Record<string, string>>;
  phase?: 'P0' | 'P1' | 'brand';
  rtl: 'none' | 'mirror';
  status: 'draft' | 'reviewed' | 'deprecated';
  viewBox: readonly [number, number, number, number];
  defaultVariant?: string;
  provenance: Readonly<{ author: string; method: string; brief: string; [key: string]: unknown }>;
  variants: Readonly<Record<string, IconVariantSource>>;
}>;
export type SourceDocument = Readonly<{ path: string; value: unknown }>;
export type ArtworkLicense = Readonly<{
  spdx: string;
  url: string;
  credit: string;
  source: string;
}>;
export type IconSchema = Readonly<{
  schemaVersion: number;
  generatorVersion: string;
  numericPrecision: number;
  idPattern: string;
  variantPattern: string;
  statuses: readonly string[];
  uiViewBox: readonly number[];
  nodeAttributes: Readonly<Record<IconTag, readonly string[]>>;
  commonAttributes: readonly string[];
}>;
export type AliasReference = Readonly<{ target: string; variant: string; direction: 'none' | 'mirror' }>;
export type LoadedRepository = Readonly<{
  artwork: ReadonlyMap<string, Record<string, { source: string; svg: string }>>;
  schema: SourceDocument;
  catalog: SourceDocument;
  definitions: readonly SourceDocument[];
  roles?: SourceDocument;
  migrations: readonly SourceDocument[];
  brandProfiles: readonly SourceDocument[];
}>;
export type ValidatedRepository = Readonly<{
  schema: IconSchema;
  catalogVersion: string;
  uiArtworkLicense: ArtworkLicense;
  definitions: readonly Readonly<{ source: string; icon: IconSource }>[];
  aliases: Readonly<Record<string, AliasReference>>;
  roles: Readonly<Record<string, AliasReference>>;
  brandProfiles: readonly SourceDocument[];
}>;
export type NormalizedVariant = Readonly<{ style: Attributes; nodes: readonly IconNode[] }>;
export type NormalizedIcon = Readonly<{
  id: string;
  source: string;
  category: string;
  labels: Readonly<Record<string, string>>;
  phase?: 'P0' | 'P1' | 'brand';
  rtl: 'none' | 'mirror';
  status: string;
  viewBox: readonly [number, number, number, number];
  defaultVariant: string;
  provenance: IconSource['provenance'];
  variants: Readonly<Record<string, NormalizedVariant>>;
}>;
export type NormalizedBundle = Readonly<{
  schemaVersion: number;
  catalogVersion: string;
  uiArtworkLicense: ArtworkLicense;
  generatorVersion: string;
  sourceHash: string;
  contentHash: string;
  icons: readonly NormalizedIcon[];
  aliases: Readonly<Record<string, AliasReference>>;
  roles: Readonly<Record<string, AliasReference>>;
}>;
export type GeneratedVariant = NormalizedVariant & Readonly<{ svg: string }>;
export type GeneratedIcon = Omit<NormalizedIcon, 'source' | 'provenance'> & Readonly<{
  variants: Readonly<Record<string, GeneratedVariant>>;
}>;
