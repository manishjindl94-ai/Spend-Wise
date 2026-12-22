export default function PageHeader({ title, subtitle, action }) {
  return (
    <div className="page-header mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-[-.04em] sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
