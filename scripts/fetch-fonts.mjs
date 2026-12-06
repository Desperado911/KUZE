// Run once to refresh the self-hosted Google Fonts. No runtime network dependency.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { root } from './build.mjs';
const folder = path.join(root, 'site/assets/fonts');
await mkdir(folder, { recursive: true });
const endpoint = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Manrope:wght@400;500;600&display=swap';
const response = await fetch(endpoint, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' } });
if (!response.ok) throw new Error(`Fonts CSS: ${response.status}`);
const css = await response.text();
const blocks = [...css.matchAll(/\/\*\s*(cyrillic|latin)\s*\*\/\s*(@font-face\s*\{[\s\S]*?\})/g)].map(match => match[0]);
if (!blocks.length) throw new Error('Expected Cyrillic and Latin font subsets: ' + css.slice(0, 400));
let local = blocks.join('\n\n');
const urls = [...new Set([...local.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(match => match[1]))];
for (let i = 0; i < urls.length; i++) {
  const font = await fetch(urls[i]);
  if (!font.ok) throw new Error(`Font download: ${font.status}`);
  const name = `font-${i + 1}.woff2`;
  await writeFile(path.join(folder, name), Buffer.from(await font.arrayBuffer()));
  local = local.replaceAll(urls[i], `/assets/fonts/${name}`);
}
await writeFile(path.join(folder, 'fonts.css'), local);
for (const [family, directory] of [['CormorantGaramond', 'cormorantgaramond'], ['Manrope', 'manrope']]) {
  const license = await fetch(`https://raw.githubusercontent.com/google/fonts/main/ofl/${directory}/OFL.txt`);
  if (!license.ok) throw new Error(`Font license: ${family}`);
  await writeFile(path.join(folder, `${family}-OFL.txt`), await license.text());
}
console.log(`Self-hosted fonts: ${urls.length} files, Cyrillic and Latin`);
