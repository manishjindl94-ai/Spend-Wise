import { useEffect } from 'react'
import { CircleCheck, X } from 'lucide-react'

export default function SuccessToast({ message, onDismiss }) {
  useEffect(() => {
    if (!message) return undefined
    const timer = window.setTimeout(onDismiss, 5000)
    return () => window.clearTimeout(timer)
  }, [message, onDismiss])
  if (!message) return null
  return <div role="status" className="fixed bottom-4 right-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-income/30 bg-surface px-4 py-3 text-sm text-ink shadow-[var(--shadow)]">
    <CircleCheck size={18} className="shrink-0 text-income"/><span>{message}</span>
    <button type="button" onClick={onDismiss} aria-label="Dismiss notification" className="btn-quiet"><X size={16}/></button>
  </div>
}
