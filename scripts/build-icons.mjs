// Draws every size of the app icon from one mark. Run it after a change to the logo: npm run icons
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const mark = `<path d="M100 18a82 82 0 0 1 82 82" fill="none" stroke="#06B6D4" stroke-width="18" stroke-linecap="round"/><path d="M100 182a82 82 0 0 1-82-82" fill="none" stroke="#06B6D4" stroke-width="18" stroke-linecap="round" opacity="0.4"/><g transform="rotate(45 100 100)"><path d="M66 100V68a34 34 0 0 1 68 0v32Z" fill="#10B981"/><path d="M66 100v32a34 34 0 0 0 68 0v-32Z" fill="#EEF6F6"/></g>`;
/** @param {number} radius @param {number} scale share of the icon that the mark takes */
const icon = (radius, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="${radius}" fill="#0A1119"/><g transform="translate(${100 - 100 * scale} ${100 - 100 * scale}) scale(${scale})">${mark}</g></svg>`;
const out = new URL("../public/icons/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("icon.svg", out), icon(46, 0.76));
const png = (svg, size, name) => sharp(Buffer.from(svg), { density: 1200 }).resize(size, size).png().toFile(new URL(name, out).pathname);
await png(icon(46, 0.76), 192, "icon-192.png");
await png(icon(46, 0.76), 512, "icon-512.png");
// Android and iOS cut these to their own shape, so they fill the square and keep the mark clear of the edge.
await png(icon(0, 0.6), 512, "maskable-512.png");
await png(icon(0, 0.7), 180, "apple-touch-icon.png");
