import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Card, { CardHeader } from '../ui/Card.jsx'
import ChartTooltip from '../ui/ChartTooltip.jsx'
import { CATEGORIES } from '../../data/categories.js'
import { chartScale } from '../../lib/chartData.js'
import { money, moneyAxis, monthDate, percent } from '../../lib/format.js'

const tick = { fill: 'var(--muted)', fontSize: 11 }
const tooltipStyle = { zIndex: 5 }
const legendStyle = { fontSize: 12, color: 'var(--muted)' }

function NetLegend() {
  return <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: 'var(--income)' }}/>Positive / zero</span>
    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: 'var(--expense)' }}/>Negative</span>
  </div>
}

function MonthlyChart({ monthly, net = false }) {
  const active = monthly.filter(point => point.income !== 0 || point.expenses !== 0)
  const data = (active.length === 1 ? active : monthly).map(point => ({
    ...point, label: monthDate(point.year, point.month),
    ...(point.income === 0 && point.expenses === 0 ? { income: null, expenses: null, net: null } : {}),
  }))
  const scale = chartScale(data.flatMap(point => net ? [point.net] : [point.income, point.expenses]))
  const height = active.length === 1 ? 220 : 300
  if (!active.length) return <div className="chart-empty-state">No recorded income or expenses in this range.</div>
  if (net && active.every(point => point.net === 0)) return <div className="chart-empty-state"><div><p className="font-semibold text-ink">{money(0)}</p><p className="mt-1">Income and expenses balance in each recorded month.</p></div></div>
  return <div className="chart-frame" style={{ height }}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 12 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 6"/>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} minTickGap={12} dy={6}/>
        <YAxis axisLine={false} tickLine={false} width={80} tick={tick} domain={scale.domain} ticks={scale.ticks} tickFormatter={value => moneyAxis(value, scale.step)}/>
        {scale.domain[0] < 0 && <ReferenceLine y={0} stroke="var(--line-strong)"/>}
        <Tooltip content={<ChartTooltip signedKeys={net ? ['net'] : []}/>} wrapperStyle={tooltipStyle}
          cursor={{ fill: 'var(--chart-hover-fill)' }}/>
        <Legend verticalAlign="top" align="center" height={30} wrapperStyle={legendStyle} content={net ? <NetLegend/> : undefined}/>
        {net ? <Bar dataKey="net" name="Net cash flow" maxBarSize={48} radius={[5, 5, 0, 0]}>
          {data.map(point => <Cell key={point.label} fill={point.net >= 0 ? 'var(--income)' : 'var(--expense)'}/>)}
        </Bar> : <>
          <Bar dataKey="income" name="Income" fill="var(--income)" maxBarSize={40} radius={[5, 5, 0, 0]}/>
          <Bar dataKey="expenses" name="Expenses" fill="var(--expense)" maxBarSize={40} radius={[5, 5, 0, 0]}/>
        </>}
      </BarChart>
    </ResponsiveContainer>
  </div>
}

function CategoryChart({ items, color, name }) {
  const scale = chartScale(items.map(item => item.total))
  const height = Math.max(145, items.length * 34 + 60)
  const total = items.reduce((sum, item) => sum + item.total, 0)
  if (!items.length) return <div className="chart-empty-state">No {name.toLowerCase()} categories in the selected dates.</div>
  return <>
    <div className="chart-frame" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={items} layout="vertical" margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="4 6"/>
          <XAxis type="number" axisLine={false} tickLine={false} tick={tick} domain={scale.domain} ticks={scale.ticks} minTickGap={12} tickFormatter={value => moneyAxis(value, scale.step)}/>
          <YAxis type="category" dataKey="category" axisLine={false} tickLine={false} width={100} tick={tick} interval={0}/>
          <Tooltip content={<ChartTooltip/>} wrapperStyle={tooltipStyle} cursor={{ fill: 'var(--chart-hover-fill)' }}/>
          <Bar dataKey="total" name={name} fill={color} radius={[0, 5, 5, 0]} barSize={18}>
            {items.map(item => <Cell key={item.category} fill={CATEGORIES[item.category]?.color || color}/>)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <ul className="mt-2 divide-y divide-line" aria-label={name + ' category totals'}>
      {items.map(item => <li key={item.category} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: CATEGORIES[item.category]?.color || color }}/>{item.category}</span>
        <span className="text-right tabular-nums"><b>{money(item.total)}</b> <span className="text-xs text-muted">· {percent(item.total / total * 100)}</span></span>
      </li>)}
    </ul>
  </>
}

export default function AnalyticsCharts({ monthly, expenseCategories, incomeCategories }) {
  return <div className="grid items-stretch gap-6 lg:grid-cols-2">
    <Card variant="purple" className="flex flex-col p-4 sm:p-5"><div className="min-h-[4.5rem]"><CardHeader title="Income vs expenses"/></div><MonthlyChart monthly={monthly}/></Card>
    <Card variant="purple" className="flex flex-col p-4 sm:p-5"><div className="min-h-[4.5rem]"><CardHeader title="Monthly net cash flow" subtitle="Income minus expenses"/></div><MonthlyChart monthly={monthly} net/></Card>
    {[['Expenses by category', expenseCategories, 'var(--expense)', 'Spending'], ['Income by category', incomeCategories, 'var(--income)', 'Income']].map(([title, items, color, name]) =>
      <Card key={title} variant="purple" className="p-4 sm:p-5"><CardHeader title={title} subtitle="Selected date range · highest first"/><CategoryChart items={items} color={color} name={name}/></Card>)}
  </div>
}
