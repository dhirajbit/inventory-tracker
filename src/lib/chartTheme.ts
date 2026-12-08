// Validated categorical palette (dataviz reference instance, light mode). Fixed order, never cycled.
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
export const OTHER = '#a3a8a5'
export const AXIS = { fontSize: 11, fill: '#6b756f' }
export const GRID = '#efe7d8'

/** Keep top N, fold the rest into "Other" so we never invent a 9th hue. */
export function foldTop<T extends { name: string; value: number }>(rows: T[], n = 7) {
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  if (sorted.length <= n + 1) return sorted.map((r, i) => ({ ...r, color: SERIES[i] }))
  const top = sorted.slice(0, n).map((r, i) => ({ ...r, color: SERIES[i] }))
  const rest = sorted.slice(n).reduce((s, r) => s + r.value, 0)
  return [...top, { name: 'Other', value: rest, color: OTHER } as T & { color: string }]
}
