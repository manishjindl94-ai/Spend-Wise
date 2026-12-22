const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false })

function percentNumber(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0'
  const formatted = formatter.format(number)
  return formatted === '-0' ? '0' : formatted
}

function formatPercent(value) {
  return percentNumber(value) + '%'
}

function formatMoney(value, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number.isFinite(Number(value)) ? Number(value) : 0)
}

module.exports = { percentNumber, formatPercent, formatMoney }
