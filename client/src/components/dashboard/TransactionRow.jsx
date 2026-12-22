import { Pencil, Trash2 } from 'lucide-react'
import CategoryIcon from '../ui/CategoryIcon.jsx'
import { shortDate, signedMoney } from '../../lib/format.js'
import { transactionDateLabel } from '../../lib/unifiedTransactions.js'
import ActionIconButton from '../ui/ActionIconButton.jsx'

export default function TransactionRow({ tx, onEdit, onDelete, busy = false }) {
  const income = tx.amount > 0
  const categoryLabel = typeof tx.category === 'string' && tx.category.trim() ? tx.category : 'Uncategorized'
  if (onEdit || onDelete) return <li className="transaction-item transaction-table-row rounded-xl">
    <div className="flex min-w-0 items-center gap-2.5"><CategoryIcon category={categoryLabel}/><p className="min-w-0 break-words text-sm font-semibold">{tx.title}</p></div>
    <p className="text-sm text-muted"><span className="transaction-cell-label">Category · </span>{categoryLabel}</p>
    <p className="text-sm text-muted"><span className="transaction-cell-label">Date · </span>{transactionDateLabel(tx.date)}</p>
    <p className={`min-w-0 break-words text-sm font-bold tabular-nums md:text-right ${income ? 'text-income' : 'text-expense'}`}>{signedMoney(tx.amount)}</p>
    <div className="flex items-center gap-1.5">
      {onEdit && <ActionIconButton label={`Edit ${tx.title}`} onClick={onEdit} disabled={busy}><Pencil size={16}/></ActionIconButton>}
      {onDelete && <ActionIconButton label={`Delete ${tx.title}`} tone="danger" onClick={onDelete} disabled={busy}><Trash2 size={16}/></ActionIconButton>}
    </div>
  </li>
  return (
    <li className="transaction-item flex items-center gap-3 rounded-xl transition-[border-color,background,transform] duration-200">
      <CategoryIcon category={categoryLabel} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{tx.title}</p>
        <p className="text-[13px] text-muted">{tx.type ? `${tx.type === 'income' ? 'Income' : 'Expense'} · ` : ''}{categoryLabel} · {shortDate(tx.date)}</p>
      </div>
      <p className={`transaction-amount shrink-0 text-sm font-bold tabular-nums ${income ? 'text-income' : 'text-expense'}`}>{signedMoney(tx.amount)}</p>
      {(onEdit || onDelete) && <div className="flex shrink-0 items-center gap-1">
        {onEdit && <button type="button" onClick={onEdit} disabled={busy} aria-label={`Edit ${tx.title}`} className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-brand/10 hover:text-brand disabled:opacity-50"><Pencil size={16} /></button>}
        {onDelete && <button type="button" onClick={onDelete} disabled={busy} aria-label={`Delete ${tx.title}`} className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-expense/10 hover:text-expense disabled:opacity-50"><Trash2 size={16} /></button>}
      </div>}
    </li>
  )
}
