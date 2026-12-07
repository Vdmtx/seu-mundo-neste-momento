const HOUR = 3_600_000;
export const PRIMARY_MAX_AGE_MS = 12 * HOUR;
export const FALLBACK_MAX_AGE_MS = 8 * HOUR;

export function isPrimary(grid) {
  return Boolean(grid?.modelRun && Number.isFinite(grid.nativeResolution) && grid.nativeResolution > 0 && grid.nativeResolution <= .25);
}

export function usableTemperature(grid, maxAge, now = Date.now()) {
  const age = now - Date.parse(grid?.observedAt || '');
  return Number.isFinite(age) && age >= 0 && age < maxAge &&
    Number.isInteger(grid?.rows) && Number.isInteger(grid?.columns) &&
    grid.rows > 0 && grid.columns > 0 && Array.isArray(grid.values) &&
    grid.rows * grid.columns === grid.values.length && grid.values.some(Number.isFinite);
}

export function selectTemperature(primary, fallback, now = Date.now()) {
  if (isPrimary(primary) && usableTemperature(primary, PRIMARY_MAX_AGE_MS, now)) {
    return { ...primary, quality: 'primary' };
  }
  const alternatives = [fallback, primary].filter(grid =>
    grid?.model === 'gfs_seamless' && usableTemperature(grid, FALLBACK_MAX_AGE_MS, now));
  alternatives.sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));
  if (!alternatives.length) return null;
  return { ...alternatives[0], quality: 'fallback' };
}
