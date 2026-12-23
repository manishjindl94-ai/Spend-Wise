import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import Card, { CardHeader } from '../ui/Card.jsx'
import { EXPENSE_CATEGORIES, INCOME_ONLY_CATEGORIES } from '../../data/categories.js'
import { money, moneyCompact, monthDate, percent } from '../../lib/format.js'

const CATEGORY_TONES = [
  'var(--chart-purple)', 'var(--chart-pink)', 'var(--chart-cyan)',
  '#a75fe5', '#dc76d4', '#7765d9', 'var(--brand-lavender)',
]
const categoryTone = (name) => CATEGORY_TONES[EXPENSE_CATEGORIES.indexOf(name)] || 'var(--brand-lavender)'

function CategoryTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const value = Number(item.value) || 0
  return <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-[var(--shadow)]">
    <p className="font-semibold text-ink">{item.name}</p>
    <p className="mt-1 text-muted">{money(value)} · {percent(total > 0 ? value / total * 100 : 0)}</p>
  </div>
}

export default function CategoryBreakdown({ byCategory, month, year }) {
  const data = (Array.isArray(byCategory) ? byCategory : [])
    .filter(({ category, total }) => typeof category === 'string' && !INCOME_ONLY_CATEGORIES.includes(category) && Number.isFinite(Number(total)) && Number(total) > 0)
    .map(({ category, total }) => ({ name: category, value: Number(total) }))
    .sort((a, b) => b.value - a.value)
  const total = data.reduce((sum, item) => sum + item.value, 0)
  const [active, setActive] = useState(null)
  const focus = active === null ? null : data[active]
  const centerValue = focus?.value ?? total
  const fullValue = money(centerValue)
  return <Card delay={260} className="overview-category h-full p-4 sm:p-5">
    <CardHeader title="Spending by category" subtitle={monthDate(year, month) + ' · Total ' + money(total)}/>
    {!data.length ? <div className="chart-empty-state min-h-[220px]"><div><p className="font-medium text-ink">No expenses this month</p><p className="mt-1 text-sm text-muted">Add an expense to see category spending.</p></div></div> : <>
      <div className="category-donut relative mx-auto h-[220px] w-full max-w-[260px]">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius="60%" outerRadius="89%"
              paddingAngle={data.length > 1 ? 2 : 0} cornerRadius={4} stroke="none" onMouseEnter={(_, index) => setActive(index)} onMouseLeave={() => setActive(null)}>
              {data.map((item, index) => <Cell key={item.name} fill={categoryTone(item.name)} fillOpacity={active === null || active === index ? 1 : 0.4}/>)}
            </Pie>
            <Tooltip content={<CategoryTooltip total={total}/>} wrapperStyle={{ zIndex: 5 }}/>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-[23%] text-center">
          <span className="max-w-full text-xs leading-tight text-muted [overflow-wrap:anywhere]">{focus?.name || 'Total spent'}</span>
          <span title={fullValue} aria-label={fullValue} className="mt-1 max-w-full font-display text-base font-semibold leading-tight tabular-nums [overflow-wrap:anywhere]">{fullValue.length > 13 ? moneyCompact(centerValue) : fullValue}</span>
        </div>
      </div>
      <ul className="mt-3 space-y-1" aria-label="Category spending legend">
        {data.map((item, index) => <li key={item.name} tabIndex={0} onFocus={() => setActive(index)} onBlur={() => setActive(null)}
          onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)}
          style={{ '--row-accent': categoryTone(item.name) }}
          className={'category-legend-row flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-2 text-sm ' + (active === index ? 'is-highlighted' : '')}>
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: categoryTone(item.name) }}/>
          <span className="min-w-0 flex-1 font-medium">{item.name}</span>
          <span className="text-xs tabular-nums text-muted">{percent(item.value / total * 100)}</span>
          <span className="ml-auto text-right font-semibold tabular-nums">{money(item.value)}</span>
        </li>)}
      </ul>
    </>}
  </Card>
}
