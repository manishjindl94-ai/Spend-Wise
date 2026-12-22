const formatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false })

export function budgetPercent(value) {
  const number = Number(value)
  return (Number.isFinite(number) ? formatter.format(number) : '0.0') + '%'
}
