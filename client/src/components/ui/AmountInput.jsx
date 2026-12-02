export default function AmountInput({ className = '', onWheel, ...props }) {
  function handleWheel(event) {
    event.currentTarget.blur()
    onWheel?.(event)
  }

  return (
    <input
      type="number"
      inputMode="decimal"
      onWheel={handleWheel}
      className={`amount-input ${className}`.trim()}
      {...props}
    />
  )
}
