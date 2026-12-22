export const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'AED', 'JPY', 'CAD', 'AUD']
export let CURRENCY = 'USD'

const formatters = new Map()
const axisFormatters = new Map()
export function setCurrency(currency) {
  CURRENCY = SUPPORTED_CURRENCIES.includes(currency) ? currency : 'USD'
}
function getFormatters() {
  if (!formatters.has(CURRENCY)) {
    formatters.set(CURRENCY, {
      full: new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY }),
      whole: new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY, maximumFractionDigits: 0 }),
      compact: new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY, notation: 'compact', maximumFractionDigits: CURRENCY === 'JPY' ? 0 : 1 }),
    })
  }
  return formatters.get(CURRENCY)
}

const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0)

export const money = (n) => getFormatters().full.format(num(n))
export const moneyWhole = (n) => getFormatters().whole.format(num(n))
export const moneyCompact = (n) => getFormatters().compact.format(num(n))
export function moneyAxis(value, step) {
  if (step >= 1000) return moneyCompact(value)
  const digits = Math.min(4, Math.max(0, -Math.floor(Math.log10(step || 1))))
  const key = CURRENCY + ':' + digits
  if (!axisFormatters.has(key)) axisFormatters.set(key, new Intl.NumberFormat('en-US', {
    style: 'currency', currency: CURRENCY, minimumFractionDigits: 0, maximumFractionDigits: digits,
  }))
  return axisFormatters.get(key).format(num(value))
}
export const signedMoney = (n) => {
  const value = num(n)
  return (value > 0 ? '+' : value < 0 ? '−' : '') + getFormatters().full.format(Math.abs(value))
}
const percentFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false })
export const percent = (n) => {
  const formatted = percentFormatter.format(num(n))
  return (formatted === '-0' ? '0' : formatted) + '%'
}
export const currencySymbol = () => getFormatters().full.formatToParts(0).find((part) => part.type === 'currency')?.value || CURRENCY
export function displayDate(value) {
  const date = typeof value === 'string' ? new Date(value + 'T00:00:00') : value
  return date instanceof Date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
}
export const monthDate = (year, month) => new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })

export const shortDate = (d) => (typeof d === 'string' ? new Date(`${d}T00:00:00`) : d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const longDate = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
export const greeting = (d = new Date()) => {
  const h = d.getHours()
  return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}
