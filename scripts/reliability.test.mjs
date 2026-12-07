import test from 'node:test';
import assert from 'node:assert/strict';
import { selectTemperature, PRIMARY_MAX_AGE_MS, FALLBACK_MAX_AGE_MS } from './temperature-policy.mjs';
import { verifyPublished } from './verify-published.mjs';

const now = Date.parse('2026-12-07T12:00:00Z');
const iso = ago => new Date(now - ago).toISOString();
const row = (ago, extra = {}) => ({ observedAt: iso(ago), step: 1, rows: 1, columns: 2, values: [17, null], ...extra });
const primary = ago => row(ago, { model: 'GFS 0.25°', modelRun: iso(5_000), nativeResolution: .25, texture: 'data/temperature-globe.webp' });
const fallback = ago => row(ago, { model: 'gfs_seamless', step: 12 });

test('prefere NOAA válida mesmo com contingência mais recente', () => {
  assert.equal(selectTemperature(primary(PRIMARY_MAX_AGE_MS - 1), fallback(2000), now).quality, 'primary');
});
test('grade NOAA vence pelo horário válido, não pela data do arquivo', () => {
  assert.equal(selectTemperature({ ...primary(PRIMARY_MAX_AGE_MS), generatedAt: iso(0) }, fallback(1000), now).quality, 'fallback');
});
test('aceita contingência legada e rejeita grade vencida, futura ou truncada', () => {
  assert.equal(selectTemperature(fallback(1000), null, now).quality, 'fallback');
  assert.equal(selectTemperature(primary(-1), fallback(FALLBACK_MAX_AGE_MS), now), null);
  assert.equal(selectTemperature({ ...primary(1000), values: [17] }, null, now), null);
});
function fixture(grid, gridFile, remote = {}, opts = {}) {
  const snapshot = JSON.stringify({ generatedAt: iso(0), temperatureGrid: grid });
  const files = { 'data/snapshot.json': snapshot, [gridFile]: JSON.stringify(grid), 'data/temperature-globe.webp': 'webp' };
  const seen = [];
  return {
    seen,
    options: {
      read: async path => Buffer.from(files[path]),
      fetcher: async url => {
        assert.equal(url.origin, 'https://example.test');
        assert.match(url.pathname, /^\/map\/data\//);
        assert.ok(url.searchParams.get('verify'));
        const path = url.pathname.slice('/map/'.length);
        seen.push(path);
        const body = typeof remote[path] === 'function' ? remote[path]() : remote[path] ?? files[path];
        return new Response(body ?? null, { status: body == null ? 404 : 200 });
      },
      sleep: async () => {},
      attempts: 2,
      ...opts
    }
  };
}
test('verifica snapshot, grade NOAA e textura na URL de projeto', async () => {
  const { options } = fixture(primary(1000), 'data/temperature.json');
  const result = await verifyPublished('https://example.test/map', options);
  assert.deepEqual(result.paths, ['data/snapshot.json', 'data/temperature.json', 'data/temperature-globe.webp']);
});
test('espera a propagação da contingência sem exigir textura NOAA', async () => {
  let hits = 0;
  const grid = fallback(1000);
  const { options, seen } = fixture(grid, 'data/temperature-fallback.json', {
    'data/temperature-fallback.json': () => ++hits === 1 ? 'versão antiga' : JSON.stringify(grid)
  });
  await verifyPublished('https://example.test/map/', options);
  assert.equal(hits, 2);
  assert.equal(seen.includes('data/temperature-globe.webp'), false);
});
test('não aceita o deploy se o snapshot público continuar atrasado', async () => {
  const { options } = fixture(primary(1000), 'data/temperature.json', { 'data/snapshot.json': 'antigo' }, { attempts: 1 });
  await assert.rejects(verifyPublished('https://example.test/map/', options), /conteúdo público diferente/);
});
