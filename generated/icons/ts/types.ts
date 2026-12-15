// GENERATED FROM ORIGINAL DUSKMOON YAML — DO NOT EDIT
export type IconAttribute = string | number;
export type IconNode = Readonly<{ tag: 'path' | 'line' | 'rect' | 'circle' | 'ellipse' | 'polyline' | 'polygon'; attrs: Readonly<Record<string, IconAttribute>> }>;
export type IconVariant = Readonly<{ style: Readonly<Record<string, IconAttribute>>; nodes: readonly IconNode[]; svg: string }>;
export type IconDefinition = Readonly<{ id: string; category: string; labels: Readonly<Record<string, string>>; phase?: 'P0' | 'P1' | 'brand'; viewBox: readonly [number, number, number, number]; rtl: 'none' | 'mirror'; status: string; defaultVariant: string; variants: Readonly<Record<string, IconVariant>> }>;
export type IconReference = Readonly<{ target: string; variant: string; direction: 'none' | 'mirror' }>;
