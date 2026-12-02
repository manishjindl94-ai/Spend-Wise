const TONES = { ok: 'bg-brand', warn: 'bg-warn', over: 'bg-expense', done: 'bg-income' }

export default function ProgressBar({ value, tone = 'ok', label }) {
  const pct = Math.max(0, Math.min(100, value || 0))
  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-surface2"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={`bar-fill h-full rounded-full ${TONES[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  )
}
