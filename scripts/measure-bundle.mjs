import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const label = process.argv[2];
if (!/^[a-z-]+$/.test(label || '')) throw new Error('Supply a report label, such as baseline.');
const root = new URL('../', import.meta.url);
const manifest = JSON.parse(
  await readFile(new URL('client/dist/.vite/manifest.json', root), 'utf8'),
);
const entry = Object.values(manifest).find((chunk) => chunk.isEntry);
if (!entry) throw new Error('Build with --manifest first.');
const seen = new Set();
const files = [];
async function visit(chunk) {
  if (seen.has(chunk.file)) return;
  seen.add(chunk.file);
  const bytes = await readFile(new URL(`client/dist/${chunk.file}`, root));
  files.push({ file: chunk.file, bytes: bytes.length, gzipBytes: gzipSync(bytes).length });
  for (const key of chunk.imports || []) await visit(manifest[key]);
}
await visit(entry);
const report = {
  description:
    'Initial JavaScript: entry plus recursive static imports; excludes lazy routes, CSS, images and fonts. Gzip is measured per file.',
  files,
  initialBytes: files.reduce((sum, file) => sum + file.bytes, 0),
  initialGzipBytes: files.reduce((sum, file) => sum + file.gzipBytes, 0),
  deferredChunks: Object.values(manifest)
    .filter((chunk) => chunk.isDynamicEntry)
    .map((chunk) => chunk.file),
};
await mkdir(new URL('docs/performance/', root), { recursive: true });
await writeFile(
  new URL(`docs/performance/${label}-bundle.json`, root),
  JSON.stringify(report, null, 2) + '\n',
);
console.log(JSON.stringify(report, null, 2));
