import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, Package, Plus, Shapes, Menu, History, Truck, Settings as Cog, LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from './Auth'
import { Suspense, useEffect } from 'react'
import { useStockSheet } from './StockSheet'
import { useSettings } from '../lib/hooks'
import { cx } from '../lib/utils'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/items', label: 'Items', icon: Package },
  { to: '/categories', label: 'Categories', icon: Shapes },
  { to: '/history', label: 'Stock log', icon: History },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/settings', label: 'Settings', icon: Cog },
]

export default function Layout() {
  const openStock = useStockSheet()
  const settings = useSettings()
  const { username, signOut, refresh, syncing } = useAuth()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  return (
    <div className="min-h-full md:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sand-200 bg-forest-900 px-4 py-6 text-sand-100 md:flex">
        <div className="mb-8 px-2">
          <img src="/brand/logo-white.png" alt={settings.resortName} className="w-40" />
          <div className="mt-3 text-xs font-medium uppercase tracking-[0.14em] text-sand-300">Store Room</div>
        </div>
        <button onClick={() => openStock()} className="mb-6 flex h-12 items-center justify-center gap-2 rounded-xl bg-terra-500 font-medium text-white hover:bg-terra-600">
          <Plus size={20} /> Stock entry
        </button>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => cx('flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors', isActive ? 'bg-white/12 text-white' : 'text-sand-300 hover:bg-white/6')}>
              <Icon size={19} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-2 border-t border-white/10 px-2 pt-4 text-sm">
          <div className="min-w-0 flex-1 truncate text-sand-300">Signed in as <b className="text-sand-100">{username}</b></div>
          <button onClick={refresh} title="Sync now" className="flex h-9 w-9 items-center justify-center rounded-lg text-sand-300 hover:bg-white/10"><RefreshCw size={16} className={syncing ? 'animate-spin' : ''} /></button>
          <button onClick={signOut} title="Sign out" className="flex h-9 w-9 items-center justify-center rounded-lg text-sand-300 hover:bg-white/10"><LogOut size={16} /></button>
        </div>
      </aside>

      {/* Opaque strip behind the iPhone status bar / Dynamic Island so scrolled content never shows under the clock */}
      <div aria-hidden className="h-safe-top pointer-events-none fixed inset-x-0 top-0 z-30 bg-sand-50 md:hidden" />

      <main className="app-main min-w-0 flex-1">
        <Suspense fallback={<div className="p-8 text-center text-sm text-muted">Loading…</div>}><Outlet /></Suspense>
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-sand-200 bg-white/95 backdrop-blur pb-safe md:hidden">
        <div className="relative grid h-16 grid-cols-5">
          <Tab to="/" label="Home" icon={LayoutDashboard} end />
          <Tab to="/items" label="Items" icon={Package} />
          <div className="flex items-start justify-center">
            <button onClick={() => openStock()} aria-label="Stock entry"
              className="-mt-6 flex h-15 w-15 items-center justify-center rounded-full bg-terra-500 text-white shadow-lg shadow-terra-500/30 ring-4 ring-sand-50 active:scale-95 transition-transform">
              <Plus size={28} />
            </button>
          </div>
          <Tab to="/categories" label="Categories" icon={Shapes} />
          <Tab to="/more" label="More" icon={Menu} match={['/more', '/history', '/suppliers', '/settings']} />
        </div>
      </nav>
    </div>
  )
}

function Tab({ to, label, icon: Icon, end, match }: { to: string; label: string; icon: typeof Package; end?: boolean; match?: string[] }) {
  const { pathname } = useLocation()
  return (
    <NavLink to={to} end={end}
      className={({ isActive }) => cx('flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium',
        isActive || match?.some((m) => pathname.startsWith(m)) ? 'text-forest-700' : 'text-muted')}>
      <Icon size={22} />{label}
    </NavLink>
  )
}
