export const CURRENCY = 'USD' // change to 'INR', 'EUR', 'GBP'... to switch currency everywhere

const full = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY })
const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY, maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY, notation: 'compact', maximumFractionDigits: 1 })

const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0)

export const money = (n) => full.format(num(n))
export const moneyWhole = (n) => whole.format(num(n))
export const moneyCompact = (n) => compact.format(num(n))
export const signedMoney = (n) => {
  const value = num(n)
  return (value > 0 ? '+' : value < 0 ? '−' : '') + full.format(Math.abs(value))
}
export const percent = (n) => `${Math.round(num(n))}%`

export const shortDate = (d) => (typeof d === 'string' ? new Date(`${d}T00:00:00`) : d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const longDate = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
export const greeting = (d = new Date()) => {
  const h = d.getHours()
  return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}
