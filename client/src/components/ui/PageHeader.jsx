export default function PageHeader({ title, subtitle, action }) {
  return (
    <div className="page-header mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
      <div className="min-w-0">
        <p className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.2em] text-brand"><span className="size-1.5 rounded-full bg-brand shadow-[0_0_10px_color-mix(in_srgb,var(--brand)_65%,transparent)]" aria-hidden="true" />SpendWise</p>
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-[-.04em] sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
