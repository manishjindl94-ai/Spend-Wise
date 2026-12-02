import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import Card, { CardHeader } from '../ui/Card.jsx'
import { CATEGORIES, INCOME_ONLY_CATEGORIES } from '../../data/categories.js'
import { money, percent } from '../../lib/format.js'

function CategoryTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const value = Number.isFinite(Number(item.value)) ? Number(item.value) : 0
  const share = total > 0 ? (value / total) * 100 : 0
  return (
    <div className="rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[13px] shadow-[var(--shadow)]">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: item.payload?.fill || 'var(--brand)' }} />
        <span>{item.name}</span>
      </p>
      <p className="mt-1 tabular-nums text-muted">
        <b className="text-ink">{money(value)}</b> · {percent(share)} of total
      </p>
    </div>
  )
}

export default function CategoryBreakdown({ byCategory, month }) {
  const data = (Array.isArray(byCategory) ? byCategory : [])
    .filter(({ category, total }) => (
      typeof category === 'string' &&
      !INCOME_ONLY_CATEGORIES.includes(category) &&
      Number.isFinite(Number(total)) &&
      Number(total) > 0
    ))
    .map(({ category, total }) => ({
      name: category,
      value: Math.round(Number(total) * 100) / 100,
    }))
    .sort((a, b) => b.value - a.value)

  const total = data.reduce((sum, item) => sum + item.value, 0)
  const [active, setActive] = useState(null)
  const focus = active !== null ? data[active] : null
  const safeMonth = Number.isInteger(Number(month)) && Number(month) >= 1 && Number(month) <= 12 ? Number(month) : new Date().getMonth() + 1
  const monthLabel = new Date(2000, safeMonth - 1, 1).toLocaleDateString('en-US', { month: 'long' })

  return (
    <Card delay={260} className="p-5">
      <CardHeader title="Spending by category" subtitle={`${monthLabel} · Total ${money(total)}`} />
      {!data.length ? (
        <div className="chart-empty-state min-h-[260px]">
          <div>
            <p className="font-medium text-ink">No expenses this month</p>
            <p className="mt-1 text-xs text-muted">Add an expense transaction to see spending distributed by category.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="relative mx-auto h-[230px] w-full max-w-[260px]">
            <ResponsiveContainer width="100%" height={230} minWidth={0}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={102}
                  paddingAngle={data.length > 1 ? 3 : 0}
                  cornerRadius={data.length > 1 ? 6 : 0}
                  stroke="var(--surface)"
                  strokeWidth={2}
                  onMouseEnter={(_, index) => setActive(index)}
                  onMouseLeave={() => setActive(null)}
                >
                  {data.map((category, index) => (
                    <Cell
                      key={category.name}
                      fill={CATEGORIES[category.name]?.color || 'var(--brand)'}
                      fillOpacity={active === null || active === index ? 1 : 0.35}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CategoryTooltip total={total} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-content-center px-8 text-center">
              <p className="truncate text-xs text-muted">{focus ? focus.name : 'Total spent'}</p>
              <p className="font-display text-lg font-semibold tabular-nums">{money(focus ? focus.value : total)}</p>
            </div>
          </div>
          <ul className="mt-5 space-y-1" aria-label="Category spending legend">
            {data.map((category, index) => (
              <li
                key={category.name}
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
                className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors ${active === index ? 'bg-surface2' : ''}`}
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: CATEGORIES[category.name]?.color || 'var(--brand)' }} />
                <span className="min-w-0 flex-1 truncate">{category.name}</span>
                <span className="text-xs text-muted tabular-nums">{total > 0 ? percent((category.value / total) * 100) : '0%'}</span>
                <span className="w-24 text-right font-semibold tabular-nums">{money(category.value)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}
