// Renders the PNG app icons from the SVG sources in public/icons. Run: npm run icons
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

const targets = [
  // [source svg, output png, size]
  ['icon.svg', 'icon-192.png', 192],
  ['icon.svg', 'icon-512.png', 512],
  ['icon-maskable.svg', 'icon-maskable-512.png', 512],
  // iOS applies its own rounded mask and dislikes transparency, so use the full-bleed art.
  ['icon-maskable.svg', 'apple-touch-icon-180.png', 180],
  ['icon.svg', 'favicon-32.png', 32],
];

for (const [src, out, size] of targets) {
  const svg = await readFile(path.join(dir, src));
  await sharp(svg, { density: Math.ceil((72 * size) / 512) * 2 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(dir, out));
  console.log(`✓ ${out} (${size}×${size})`);
}
