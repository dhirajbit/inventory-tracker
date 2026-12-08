import { Link } from 'react-router-dom'
import { History, Truck, Settings, ChevronRight, Download, LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from '../components/Auth'
import { Card, PageHeader } from '../components/ui'
import { useInstallPrompt } from '../lib/pwa'

const LINKS = [
  { to: '/history', label: 'Stock log', sub: 'All purchases, issues, wastage & counts', icon: History },
  { to: '/suppliers', label: 'Suppliers', sub: 'Vendors, GSTIN, call / WhatsApp', icon: Truck },
  { to: '/settings', label: 'Settings', sub: 'Departments, locations, backup', icon: Settings },
]

export default function More() {
  const install = useInstallPrompt()
  const { username, signOut, refresh, syncing } = useAuth()
  return (
    <div>
      <PageHeader title="More" />
      <div className="space-y-3 px-4">
        <Card className="divide-y divide-sand-100">
          {LINKS.map(({ to, label, sub, icon: Icon }) => (
            <Link key={to} to={to} className="flex items-center gap-3 px-4 py-3.5 active:bg-sand-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-50 text-forest-700"><Icon size={20} /></span>
              <div className="flex-1"><div className="font-medium">{label}</div><div className="text-xs text-muted">{sub}</div></div>
              <ChevronRight size={18} className="text-muted" />
            </Link>
          ))}
        </Card>
        {install.canInstall && !install.installed && (
          <button onClick={install.prompt} className="flex w-full items-center gap-3 rounded-2xl bg-forest-800 px-4 py-3.5 text-left text-white">
            <Download size={20} /><div className="flex-1"><div className="font-medium">Install app</div><div className="text-xs text-forest-100">Add to home screen for quick access</div></div>
          </button>
        )}
        <Card className="divide-y divide-sand-100">
          <button onClick={refresh} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-sand-50">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand-100 text-muted"><RefreshCw size={20} className={syncing ? 'animate-spin' : ''} /></span>
            <div className="flex-1"><div className="font-medium">Sync now</div><div className="text-xs text-muted">{syncing ? 'Syncing…' : 'Pull latest data from the cloud'}</div></div>
          </button>
          <button onClick={signOut} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-sand-50">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-700"><LogOut size={20} /></span>
            <div className="flex-1"><div className="font-medium text-red-700">Sign out</div><div className="text-xs text-muted">Signed in as {username}</div></div>
          </button>
        </Card>
      </div>
    </div>
  )
}
