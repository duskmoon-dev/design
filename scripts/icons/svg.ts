import { SaxesParser } from 'saxes';
import { numberList } from './geometry';

// Parse a flat SVG document. The schema validator checks each primitive,
// presentation attribute and path before the catalog reaches any consumer.
export function parseArtwork(svg: string, path: string) {
  const xml = new SaxesParser({ xmlns: false, fileName: path });
  let depth = 0;
  let viewBox: number[] = [];
  let style: Record<string, string> = {};
  const nodes: { tag: string; attrs: Record<string, string> }[] = [];
  const unsupported = () => { throw new Error(path + ': unsupported SVG content'); };
  xml.on('doctype', unsupported);
  xml.on('processinginstruction', unsupported);
  xml.on('cdata', unsupported);
  xml.on('text', text => { if (text.trim()) unsupported(); });
  xml.on('opentag', ({ name, attributes }) => {
    if (depth === 0) {
      const { xmlns, viewBox: box, ...paint } = attributes;
      if (name !== 'svg' || xmlns !== 'http://www.w3.org/2000/svg') unsupported();
      viewBox = numberList(box, path + '.viewBox');
      style = paint;
    } else if (depth === 1) {
      nodes.push({ tag: name, attrs: attributes });
    } else unsupported();
    depth++;
  });
  xml.on('closetag', () => { depth--; });
  xml.write(svg).close();
  return { viewBox, variant: { style, nodes } };
}
