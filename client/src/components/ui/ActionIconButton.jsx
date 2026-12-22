export default function ActionIconButton({ label, tone = 'neutral', className = '', children, ...props }) {
  return <button type="button" aria-label={label} title={label}
    className={`action-icon-button ${tone === 'danger' ? 'action-icon-button--danger' : ''} ${className}`} {...props}>
    {children}
  </button>
}
