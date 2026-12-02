import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar.jsx'
import Header from '../components/layout/Header.jsx'

export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
  }, [pathname])

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="min-h-screen md:pl-[84px] xl:pl-[264px]">
        <Header onMenu={() => setMenuOpen(true)} />
        <main className="app-content mx-auto w-full max-w-[1560px] px-4 py-6 sm:px-7 sm:py-8 lg:px-10 xl:px-12">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
