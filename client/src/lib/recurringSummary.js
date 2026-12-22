// Average monthly run rate, not a forecast of dates within a calendar month.
const PER_MONTH = { daily: 365.25 / 12, weekly: 365.25 / 7 / 12, monthly: 1, yearly: 1 / 12 }

export function recurringSummary(schedules) {
  let active = 0, outflow = 0, unknownExpenses = 0
  for (const item of schedules) {
    if (item.status !== 'active') continue
    active++
    if (item.type !== 'expense') continue
    const factor = Object.hasOwn(PER_MONTH, item.frequency) ? PER_MONTH[item.frequency] : null, amount = Number(item.amount)
    if (!factor || !Number.isFinite(amount) || amount < 0) { unknownExpenses++; continue }
    outflow += amount * factor
  }
  return { active, outflow: Math.round(outflow * 100) / 100, unknownExpenses }
}

export function scheduleTitle(title) {
  const text = String(title || '').trim().replace(/\s+/g, ' ')
  return text ? text[0].toLocaleUpperCase() + text.slice(1) : 'Untitled schedule'
}
