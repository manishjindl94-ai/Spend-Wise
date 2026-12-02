import { Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function AuthShell({ children, title, subtitle, footer, footerLink, footerText }) {
  return (
    <main className="auth-shell grid min-h-screen lg:grid-cols-[1.05fr_.95fr]">
      <aside className="auth-story relative hidden flex-col justify-between border-r px-12 py-10 lg:flex xl:px-16">
        <Link to="/login" className="relative flex w-fit items-center gap-3 font-display text-lg font-semibold">
          <span className="auth-logo grid size-10 place-items-center rounded-xl bg-gradient-to-br from-brand-lavender to-brand-strong text-[var(--on-brand)]"><Wallet size={19} /></span>
          SpendWise
        </Link>
        <div className="relative max-w-lg py-12">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[.18em] text-brand">Clarity for your money</p>
          <h1 className="font-display text-[42px] font-semibold leading-[1.12] tracking-[-.04em] xl:text-[50px]">Build a calmer relationship with money.</h1>
          <p className="mt-6 max-w-md text-[15px] leading-7 text-muted">Understand your spending, set thoughtful goals, and make confident decisions one month at a time.</p>
          <div className="mt-9 flex items-center gap-2 text-xs text-muted"><span className="size-1.5 rounded-full bg-brand" />Private by design <span className="mx-1 h-3 w-px bg-line" />Your data stays yours</div>
        </div>
        <p className="text-xs text-muted">A thoughtful way to keep your finances in view.</p>
      </aside>
      <section className="auth-stage min-h-screen">
        <div className="auth-panel rise">
          <Link to="/login" className="mb-10 flex w-fit items-center gap-2 font-display text-lg font-semibold lg:hidden">
            <span className="auth-logo grid size-9 place-items-center rounded-lg bg-gradient-to-br from-brand-lavender to-brand-strong text-[var(--on-brand)]"><Wallet size={18} /></span>
            SpendWise
          </Link>
          <p className="auth-kicker text-[11px] font-semibold uppercase tracking-[.16em]">Welcome to SpendWise</p>
          <h2 className="mt-3 font-display text-[30px] font-semibold leading-tight tracking-[-.035em]">{title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-7 text-center text-sm text-muted">{footerText} <Link className="font-semibold text-brand hover:underline" to={footerLink}>{footer}</Link></p>
        </div>
      </section>
    </main>
  )
}
