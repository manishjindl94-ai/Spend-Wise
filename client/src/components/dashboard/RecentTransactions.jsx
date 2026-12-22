import { Link } from 'react-router-dom'
import Card, { CardHeader } from '../ui/Card.jsx'
import TransactionRow from './TransactionRow.jsx'

export default function RecentTransactions({ recent = [], transactions = [] }) {
  const rows=transactions.length?transactions:recent.map((item)=>({...item,type:'expense',amount:-Math.abs(item.amount)}))
  return <Card delay={320} className="p-5">
    <CardHeader title="Recent transactions" action={<Link to="/transactions?type=expenses" className="rounded-lg px-2 py-1 text-[13px] font-semibold text-brand hover:bg-brand/10">View expenses</Link>}/>
    {rows.length?<ul className="transaction-list">{rows.map((transaction)=><TransactionRow key={`${transaction.type||'expense'}-${transaction.id}`} tx={transaction.type==='expense'?{...transaction,amount:-Math.abs(transaction.amount)}:transaction}/>)}</ul>:<p className="py-10 text-center text-sm text-muted">No income or expenses recorded yet.</p>}
  </Card>
}
