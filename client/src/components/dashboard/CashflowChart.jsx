import { Bar, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Card, { CardHeader } from '../ui/Card.jsx'
import ChartTooltip from '../ui/ChartTooltip.jsx'
import { moneyCompact } from '../../lib/format.js'

const finite = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0)

export default function CashflowChart({ trend }) {
  const data = (Array.isArray(trend) ? trend : []).map((point) => {
    const income = finite(point?.income)
    const expenses = finite(point?.expenses ?? point?.total)
    const net = Number.isFinite(Number(point?.net)) ? Number(point.net) : Math.round((income - expenses) * 100) / 100
    const year = Number.isInteger(Number(point?.year)) ? Number(point.year) : new Date().getFullYear()
    const month = Number.isInteger(Number(point?.month)) ? Number(point.month) : 1
    return {
      ...point,
      income,
      expenses,
      net,
      label: new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    }
  })

  const activeMonths = data.filter((point) => point.income > 0 || point.expenses > 0).length
  const hasData = activeMonths > 0
  const hasNegativeNet = data.some((point) => point.net < 0)
  const sparseNote = activeMonths === 1 ? 'Showing 1 active month of recorded cash flow. Add transactions in other months to build a multi-month trend.' : ''

  return (
    <Card variant="purple" delay={200} className="flex flex-col p-5">
      <CardHeader
        title="Monthly cash flow"
        subtitle="Income, expenses, and net difference · last 6 months"
      />
      {hasData ? (
        <>
          <div className="chart-frame h-[320px]">
            <ResponsiveContainer width="100%" height={320} minWidth={0}>
              <ComposedChart data={data} margin={{ top: 12, right: 14, left: 4, bottom: 10 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 6" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                  tickFormatter={moneyCompact}
                  domain={hasNegativeNet ? ['auto', 'auto'] : [0, 'auto']}
                />
                {hasNegativeNet && <ReferenceLine y={0} stroke="var(--line-strong)" strokeDasharray="3 3" />}
                <Tooltip
                  content={<ChartTooltip signedKeys={['net']} />}
                  cursor={{ fill: 'color-mix(in srgb, var(--surface-2) 60%, transparent)' }}
                />
                <Legend
                  verticalAlign="top"
                  align="center"
                  height={36}
                  wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }}
                />
                <Bar dataKey="income" name="Income" fill="var(--income)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenses" name="Expenses" fill="var(--expense)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="Net difference"
                  stroke="var(--chart-purple)"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: 'var(--chart-purple)', stroke: 'var(--surface)', strokeWidth: 1.5 }}
                  activeDot={{ r: 5.5, strokeWidth: 0 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          {sparseNote && <p className="mt-2 text-xs text-muted">{sparseNote}</p>}
        </>
      ) : (
        <div className="chart-empty-state min-h-[280px]">
          <div>
            <p className="font-medium text-ink">No cash flow history yet</p>
            <p className="mt-1 text-xs text-muted">Record income or expenses to compare monthly inflows, outflows, and net savings.</p>
          </div>
        </div>
      )}
    </Card>
  )
}
