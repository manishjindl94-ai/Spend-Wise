import { Bar, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Card, { CardHeader } from '../ui/Card.jsx'
import ChartTooltip from '../ui/ChartTooltip.jsx'
import { moneyAxis, monthDate } from '../../lib/format.js'
import { chartScale, monthHasRecords } from '../../lib/chartData.js'

export default function CashflowChart({ trend }) {
  const points = (Array.isArray(trend) ? trend : []).map(point => ({
    ...point, label: monthDate(point.year, point.month), recorded: monthHasRecords(point),
  }))
  const active = points.filter(point => point.recorded)
  const data = (active.length === 1 ? active : points).map(point => ({
    ...point, income: point.recorded ? Number(point.income) || 0 : null,
    expenses: point.recorded ? Number(point.expenses ?? point.total) || 0 : null,
    net: point.recorded ? Number(point.net) || 0 : null,
  }))
  const scale = chartScale(data.flatMap(point => [point.income, point.expenses, point.net]))
  const height = active.length === 1 ? 220 : 300
  return <Card variant="purple" delay={200} className="min-w-0 p-4 sm:p-5">
    <CardHeader title="Monthly cash flow" subtitle={active.length === 1 ? 'One month of recorded cash flow' : 'Income, expenses, and net difference · last 6 months'}/>
    {active.length ? <div className="chart-frame" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 12 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 6"/>
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} minTickGap={12} dy={6}/>
          <YAxis axisLine={false} tickLine={false} width={80} tick={{ fill: 'var(--muted)', fontSize: 11 }}
            domain={scale.domain} ticks={scale.ticks} tickFormatter={value => moneyAxis(value, scale.step)}/>
          {scale.domain[0] < 0 && <ReferenceLine y={0} stroke="var(--line-strong)"/>}
          <Tooltip content={<ChartTooltip signedKeys={['net']}/>} wrapperStyle={{ zIndex: 5 }}/>
          <Legend verticalAlign="top" align="center" height={32} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }}/>
          <Bar dataKey="income" name="Income" fill="var(--income)" radius={[5, 5, 0, 0]} maxBarSize={36}/>
          <Bar dataKey="expenses" name="Expenses" fill="var(--expense)" radius={[5, 5, 0, 0]} maxBarSize={36}/>
          <Line type="linear" dataKey="net" name="Net difference" stroke="var(--chart-purple)" strokeWidth={2.5}
            dot={{ r: 3.5, fill: 'var(--chart-purple)', stroke: 'var(--surface)' }} connectNulls={false}/>
        </ComposedChart>
      </ResponsiveContainer>
    </div> : <div className="chart-empty-state min-h-[220px]"><div><p className="font-medium text-ink">No cash flow history yet</p><p className="mt-1 text-sm">Record income or expenses to see monthly cash flow.</p></div></div>}
  </Card>
}
