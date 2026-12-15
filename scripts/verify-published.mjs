import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const snapshotPath = 'data/snapshot.json';
const texturePath = 'data/temperature-globe.webp';

export async function verifyPublished(base, {
  read = readFile, fetcher = fetch, sleep = delay, attempts = 6, verifyApp = false,
} = {}) {
  const site = new URL(base.replace(/\/?$/, '/'));
  if (!['http:', 'https:'].includes(site.protocol)) throw new Error('URL pública inválida');
  const snapshotBytes = await read(snapshotPath);
  const { generatedAt, temperatureGrid } = JSON.parse(snapshotBytes);
  if (!generatedAt || !temperatureGrid) throw new Error('O artefato não tem snapshot e grade térmica');
  const fallback = temperatureGrid.quality === 'fallback' || temperatureGrid.model === 'gfs_seamless';
  const gridPath = fallback ? 'data/temperature-fallback.json' : 'data/temperature.json';
  const gridBytes = await read(gridPath);
  const grid = JSON.parse(gridBytes);
  if (grid.observedAt !== temperatureGrid.observedAt || grid.model !== temperatureGrid.model ||
      grid.modelRun !== temperatureGrid.modelRun || grid.step !== temperatureGrid.step ||
      JSON.stringify(grid.values) !== JSON.stringify(temperatureGrid.values)) {
    throw new Error('A grade do snapshot não corresponde ao arquivo do artefato');
  }
  const files = [[snapshotPath, snapshotBytes], [gridPath, gridBytes]];
  if (!fallback && temperatureGrid.texture === texturePath) files.push([texturePath, await read(texturePath)]);
  if (verifyApp) for (const path of ['index.html','app.js','i18n.js','media-context.js','media-context.css','enhancements.css','integrity.js','styles.css','bootstrap.js','experience.js','experience.css','discovery.js','daily.js','daily.css','manifest.webmanifest','icon-192.png','icon-512.png','mobile-plans.js','mobile-plans.css','adaptive.css']) files.push([path,await read(path)]);
  const expected = files.map(([path, bytes]) => [path, hash(bytes)]);
  let latest = [];
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const nonce = randomUUID();
    const results = await Promise.allSettled(expected.map(async ([path, digest]) => {
      const url = new URL(path, site);
      url.searchParams.set('verify', nonce);
      const response = await fetcher(url, { cache: 'no-store', signal: AbortSignal.timeout(8_000) });
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      if (hash(Buffer.from(await response.arrayBuffer())) !== digest) throw new Error(`${path}: conteúdo público diferente do artefato`);
    }));
    latest = results.filter(row => row.status === 'rejected').map(row => row.reason.message);
    if (!latest.length) return { generatedAt, paths: expected.map(([path]) => path) };
    console.warn(`Tentativa ${attempt}/${attempts}: ${latest.join('; ')}`);
    if (attempt < attempts) await sleep(10_000);
  }
  throw new Error(`GitHub Pages ainda não serve o artefato esperado: ${latest.join('; ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.argv[2]) throw new Error('Informe a URL pública do deploy');
    const { generatedAt, paths } = await verifyPublished(process.argv[2],{verifyApp:process.argv.includes('--app')});
    console.log(`GitHub Pages verificado: ${generatedAt} · ${paths.join(', ')}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
