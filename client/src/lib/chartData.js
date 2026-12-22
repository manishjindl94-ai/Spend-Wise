export function monthHasRecords(point, kind = 'net') {
  if (!point) return false
  const income = point.incomeCount ?? (Number(point.income) > 0 ? 1 : 0)
  const expenses = point.expenseCount ?? (Number(point.expenses ?? point.total) > 0 ? 1 : 0)
  return kind === 'income' ? income > 0 : kind === 'expenses' ? expenses > 0 : Number(income) + Number(expenses) > 0
}

// Only join consecutive recorded months ending in the current month.
export function recordedTrend(points, kind) {
  const result = []
  for (let index = points.length - 1; index >= 0; index--) {
    const point = points[index]
    if (!monthHasRecords(point, kind)) break
    const value = kind === 'net' ? Number(point.income || 0) - Number(point.expenses ?? point.total ?? 0) : Number(point[kind] ?? point.total)
    if (!Number.isFinite(value)) break
    result.unshift(value)
  }
  return result
}

// Include zero and choose readable ticks without changing any data values.
export function chartScale(values) {
  const finite = values.map(Number).filter(Number.isFinite)
  const min = Math.min(0, ...finite), max = Math.max(0, ...finite)
  const span = max - min
  if (!span || !Number.isFinite(span)) return { domain: [0, 1], ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], step: 0.2 }
  const raw = span / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const ratio = raw / magnitude
  const step = (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10) * magnitude
  const low = Math.floor(Number((min / step).toPrecision(12))), high = Math.ceil(Number((max / step).toPrecision(12)))
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => Number(((low + i) * step).toPrecision(12)))
  return { domain: [ticks[0], ticks.at(-1)], ticks, step }
}
