import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parse, serializeOuter } from 'parse5';
import sharp from 'sharp';

async function previewFor(src, dir) {
  const file = new URL('.' + src, dir);
  if (!file.href.startsWith(dir.href)) throw new Error(`Unexpected image path: ${src}`);
  const original = await readFile(file);
  const image = sharp(original);
  const { width, height } = await image.metadata();
  // Preserve diagram pixels. Screenshots render at most 724 CSS pixels wide.
  if (src.startsWith('/projects/') && width > 1440 && /\.jpe?g$/i.test(src)) {
    image.resize({ width: 1440 });
  }
  const webp = await image.webp({ lossless: true }).toBuffer();
  if (webp.length >= original.length) return { width, height };
  const hash = createHash('sha256').update(webp).digest('hex').slice(0, 16);
  const preview = `_astro/preview-${hash}.webp`;
  await writeFile(new URL(preview, dir), webp);
  return { width, height, preview: '/' + preview };
}

function* images(node) {
  if (node.tagName === 'picture') return;
  if (node.tagName === 'img') yield node;
  for (const child of node.childNodes ?? []) yield* images(child);
}

// Both Markdown diagrams and Astro project galleries reference files in public/.
// Replace only the image tags, leaving the rest of the generated HTML untouched.
export async function optimizeImages({ dir, pages }) {
  const cache = new Map();
  for (const { pathname } of pages) {
    if (!/^(blogs|projects)\//.test(pathname)) continue;
    const file = new URL(pathname + 'index.html', dir);
    let html = await readFile(file, 'utf8');
    const document = parse(html, { sourceCodeLocationInfo: true });
    const edits = [];
    for (const img of images(document)) {
      const attrs = Object.fromEntries(img.attrs.map(({ name, value }) => [name, value]));
      if (!/^\/(cp|projects)\/.+\.(png|jpe?g)$/i.test(attrs.src) || attrs.srcset) continue;
      if (!cache.has(attrs.src)) cache.set(attrs.src, previewFor(attrs.src, dir));
      edits.push(cache.get(attrs.src).then(({ width, height, preview }) => {
        const props = { width, height, loading: 'lazy', decoding: 'async', ...attrs };
        img.attrs = Object.entries(props).map(([name, value]) => ({ name, value: String(value) }));
        const tag = serializeOuter(img);
        const replacement = preview
          ? `<picture><source type="image/webp" srcset="${preview}">${tag}</picture>`
          : tag;
        return { ...img.sourceCodeLocation, replacement };
      }));
    }
    if (!edits.length) continue;
    // Work backwards so earlier offsets remain valid.
    for (const { startOffset, endOffset, replacement } of (await Promise.all(edits)).reverse()) {
      html = html.slice(0, startOffset) + replacement + html.slice(endOffset);
    }
    await writeFile(file, html);
  }
}
