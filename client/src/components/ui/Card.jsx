export default function Card({ as: Tag = 'section', className = '', delay = 0, variant = 'glass', children, ...rest }) {
  return (
    <Tag
      className={`app-card app-card--${variant} rise min-w-0 ${className}`}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="mb-5 flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-1 text-[13px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
