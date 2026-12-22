import { money, signedMoney } from '../../lib/format.js'

export default function ChartTooltip({ active, payload, label, signedKeys = [] }) {
  if (!active || !payload?.length) return null
  return (
    <div className="max-w-[min(20rem,80vw)] rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-[var(--shadow)]">
      {label && <p className="mb-1.5 font-semibold text-ink">{label}</p>}
      {payload.map((item) => {
        const key = item.dataKey ?? item.name
        const isSigned = signedKeys.includes(key)
        const formatted = isSigned ? signedMoney(item.value) : money(item.value)
        return (
          <p key={key} className="flex flex-wrap items-center gap-2 text-muted">
            <span className="size-2 shrink-0 rounded-full" style={{ background: item.color ?? item.payload?.fill }} />
            <span>{item.name}</span>
            <b className="ml-auto pl-4 tabular-nums text-ink">{formatted}</b>
          </p>
        )
      })}
    </div>
  )
}
