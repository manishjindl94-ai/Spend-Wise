import { useId } from 'react'
import { Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Card, { CardHeader } from '../ui/Card.jsx'
import ChartTooltip from '../ui/ChartTooltip.jsx'
import { moneyAxis, monthDate } from '../../lib/format.js'
import { chartScale, monthHasRecords } from '../../lib/chartData.js'

export default function CashflowChart({ trend }) {
  const id = useId().replaceAll(':', '')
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
  const height = active.length === 1 ? 220 : 260
  return <Card variant="purple" delay={200} className="h-full min-w-0 p-4 sm:p-5">
    <CardHeader title="Monthly cash flow" subtitle={active.length === 1 ? 'One month of recorded cash flow' : 'Income, expenses, and net difference · last 6 months'}/>
    {active.length ? <div className="chart-frame" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 12 }}>
          <defs>
            <linearGradient id={id + '-income'} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-purple)" stopOpacity={0.38}/><stop offset="100%" stopColor="var(--chart-purple)" stopOpacity={0.02}/></linearGradient>
            <linearGradient id={id + '-expenses'} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-pink)" stopOpacity={0.36}/><stop offset="100%" stopColor="var(--chart-pink)" stopOpacity={0.02}/></linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 6"/>
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} minTickGap={12} dy={6}/>
          <YAxis axisLine={false} tickLine={false} width={80} tick={{ fill: 'var(--muted)', fontSize: 11 }}
            domain={scale.domain} ticks={scale.ticks} tickFormatter={value => moneyAxis(value, scale.step)}/>
          {scale.domain[0] < 0 && <ReferenceLine y={0} stroke="var(--line-strong)"/>}
          <Tooltip cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 4' }} content={<ChartTooltip signedKeys={['net']}/>} wrapperStyle={{ zIndex: 5 }}/>
          <Legend verticalAlign="top" align="center" height={32} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }}/>
          <Area type="monotone" dataKey="income" name="Income" stroke="var(--chart-purple)" strokeWidth={2} fill={'url(#' + id + '-income)'} dot={{ r: 3, fill: 'var(--chart-purple)' }} connectNulls={false}/>
          <Area type="monotone" dataKey="expenses" name="Expenses" stroke="var(--chart-pink)" strokeWidth={2} fill={'url(#' + id + '-expenses)'} dot={{ r: 3, fill: 'var(--chart-pink)' }} connectNulls={false}/>
          <Line type="monotone" dataKey="net" name="Net difference" stroke="var(--chart-cyan)" strokeWidth={1.8}
            dot={{ r: 2.5, fill: 'var(--chart-cyan)', stroke: 'var(--surface)' }} connectNulls={false}/>
        </ComposedChart>
      </ResponsiveContainer>
    </div> : <div className="chart-empty-state min-h-[220px]"><div><p className="font-medium text-ink">No cash flow history yet</p><p className="mt-1 text-sm">Record income or expenses to see monthly cash flow.</p></div></div>}
  </Card>
}
