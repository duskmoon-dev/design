import { SaxesParser } from 'saxes';
import { numberList, numericValue, parsePath } from '../icons/geometry';

// Artwork keeps groups and accessible titles. Do not broaden the flat icon grammar.
const allowed = new Map([
  ['svg', ['xmlns', 'viewBox', 'width', 'height', 'role', 'aria-labelledby', 'stroke-linecap', 'stroke-linejoin']],
  ['title', ['id']],
  ['g', ['id']],
  ['path', ['fill', 'stroke', 'fill-rule', 'd']],
]);

export function inspectSvg(svg: string, source: string) {
  const parser = new SaxesParser({ xmlns: false, fileName: source });
  const stack: string[] = [];
  const ids = new Set<string>();
  let width = 0, height = 0, paths = 0, title = '', titleId = '', label = '';
  function reject(): never { throw new Error(source + ': invalid or unsafe artwork SVG'); }
  parser.on('doctype', reject);
  parser.on('processinginstruction', reject);
  parser.on('cdata', reject);
  parser.on('text', text => {
    if (stack.at(-1) === 'title') title += text;
    else if (text.trim()) reject();
  });
  parser.on('opentag', ({ name, attributes: a }) => {
    const attributes = allowed.get(name);
    if (!attributes || Object.keys(a).some(key => !attributes.includes(key))) reject();
    if ('id' in a) {
      if (!/^[a-zA-Z][\w.-]*$/.test(a.id) || ids.has(a.id)) reject();
      ids.add(a.id);
    }
    const parent = stack.at(-1);
    if (!parent) {
      if (name !== 'svg' || a.xmlns !== 'http://www.w3.org/2000/svg' || a.role !== 'img') reject();
      if (a['stroke-linecap'] && !['round', 'square', 'butt'].includes(a['stroke-linecap'])) reject();
      if (a['stroke-linejoin'] && !['round', 'miter', 'bevel'].includes(a['stroke-linejoin'])) reject();
      label = a['aria-labelledby'];
      width = numericValue(a.width, source);
      height = numericValue(a.height, source);
      const box = numberList(a.viewBox, source);
      if (width <= 0 || height <= 0 || box.length !== 4 || box[0] || box[1] || box[2] !== width || box[3] !== height) reject();
    } else {
      if (!['svg', 'g'].includes(parent) || name === 'svg') reject();
      if (name === 'title') {
        if (parent !== 'svg' || titleId || !a.id) reject();
        titleId = a.id;
      }
      if (name === 'path') {
        for (const key of ['fill', 'stroke']) {
          if (key in a && !/^(none|#[\da-f]{6})$/i.test(a[key])) reject();
        }
        if ('fill-rule' in a && !['evenodd', 'nonzero'].includes(a['fill-rule'])) reject();
        parsePath(a.d, source, 4);
        paths++;
      }
    }
    stack.push(name);
  });
  parser.on('closetag', () => { stack.pop(); });
  parser.write(svg).close();
  if (!paths || !title.trim() || !titleId || titleId !== label) reject();
  return { width, height, title: title.trim() };
}

