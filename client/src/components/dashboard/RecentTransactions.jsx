import { Link } from 'react-router-dom'
import Card, { CardHeader } from '../ui/Card.jsx'
import TransactionRow from './TransactionRow.jsx'

export default function RecentTransactions({ recent = [], transactions = [], compact = false }) {
  const rows=transactions.length?transactions:recent.map((item)=>({...item,type:'expense',amount:-Math.abs(item.amount)}))
  return <Card delay={320} className={'h-full p-4 sm:p-5 ' + (compact ? 'recent-compact' : '')}>
    <CardHeader title="Recent transactions" action={<Link to="/transactions" className="shrink-0 rounded-lg px-1 py-1 text-xs font-semibold text-brand hover:bg-brand/10">View all</Link>}/>
    {rows.length?<ul className="transaction-list">{(compact ? rows.slice(0, 5) : rows).map((transaction)=>{
      const type = transaction.type === 'income' ? 'income' : 'expenses'
      const search = new URLSearchParams({ type, search: transaction.title || '' })
      const tx = type === 'expenses' ? {...transaction, amount:-Math.abs(transaction.amount)} : transaction
      return <TransactionRow key={`${transaction.type||'expense'}-${transaction.id}`} tx={tx} to={`/transactions?${search}`}/>
    })}</ul>:<p className="py-10 text-center text-sm text-muted">No income or expenses recorded yet.</p>}
  </Card>
}
