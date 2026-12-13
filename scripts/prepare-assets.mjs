// Renderiza os SVGs de `resources/` em PNGs no formato exigido por
// @capacitor/assets (modo de controle total) e pelo Electron.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const sourceDir = path.join(root, 'resources');
const outputDir = path.join(sourceDir, 'generated');

/** @type {Array<{ input: string, output: string, size: number }>} */
const targets = [
  { input: 'icon.svg', output: 'generated/icon-only.png', size: 1024 },
  { input: 'icon-foreground.svg', output: 'generated/icon-foreground.png', size: 1024 },
  { input: 'icon-background.svg', output: 'generated/icon-background.png', size: 1024 },
  { input: 'splash.svg', output: 'generated/splash.png', size: 2732 },
  { input: 'splash-dark.svg', output: 'generated/splash-dark.png', size: 2732 },
  // Usados pelo Electron (janela/instalador) e pela bandeja do sistema.
  { input: 'icon.svg', output: 'electron-icon.png', size: 512 },
  { input: 'icon-foreground.svg', output: 'electron-icon-foreground.png', size: 512 },
  { input: 'tray.svg', output: 'tray.png', size: 64 },
];

async function render({ input, output, size }) {
  const svg = await readFile(path.join(sourceDir, input));
  const png = await sharp(svg, { density: 384 })
    .resize(size, size, { fit: 'fill' })
    .png({ compressionLevel: 9 })
    .toBuffer();
  const destination = path.join(sourceDir, output);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, png);
  console.log(`✓ ${output} (${size}×${size})`);
}

await mkdir(outputDir, { recursive: true });
for (const target of targets) {
  await render(target);
}
console.log('\nPronto. Agora rode: pnpm assets');
