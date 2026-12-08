import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Eye, EyeOff, Lock, User } from 'lucide-react'
import { supabase, usernameToEmail } from '../lib/supabase'
import { clearLocalCache, db, ensureSeeded, pullAll } from '../lib/db'
import { Button } from './ui'

type AuthCtx = { username: string; signOut: () => Promise<void>; refresh: () => Promise<void>; syncing: boolean }
const Ctx = createContext<AuthCtx>({ username: '', signOut: async () => {}, refresh: async () => {}, syncing: false })
export const useAuth = () => useContext(Ctx)

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = async () => {
    setSyncing(true)
    try { await pullAll(); setError('') } catch (e) { setError((e as Error).message) } finally { setSyncing(false) }
  }

  // Initial load: seed defaults once, then pull everything into the local cache.
  useEffect(() => {
    if (!session) { setReady(false); return }
    let cancelled = false
    ;(async () => {
      const hasCache = (await db.settings.count()) > 0
      if (hasCache) setReady(true) // show cached data immediately, sync in background
      setSyncing(true)
      try {
        await ensureSeeded()
        await pullAll()
        setError('')
      } catch (e) {
        setError(navigator.onLine ? (e as Error).message : 'Offline: showing saved data')
      } finally {
        if (!cancelled) { setSyncing(false); setReady(true) }
      }
    })()
    return () => { cancelled = true }
  }, [session?.user.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-sync when the app comes back to the foreground (e.g. reopened from home screen).
  useEffect(() => {
    if (!session) return
    let last = Date.now()
    const onVis = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > 30_000) { last = Date.now(); refresh() }
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', refresh)
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('online', refresh) }
  }, [session]) // eslint-disable-line react-hooks/exhaustive-deps

  const signOut = async () => {
    await supabase.auth.signOut()
    await clearLocalCache()
  }

  if (session === undefined) return <Splash />
  if (!session) return <Login />
  if (!ready) return <Splash text="Loading your store room…" />
  const username = session.user.email?.split('@')[0] ?? 'admin'
  return (
    <Ctx.Provider value={{ username, signOut, refresh, syncing }}>
      {error && (
        <div className="fixed inset-x-0 top-0 z-[70] bg-amber-100 px-4 py-2 text-center text-xs text-amber-900 pt-safe">
          {error} · <button className="font-semibold underline" onClick={refresh}>Retry</button>
        </div>
      )}
      {children}
    </Ctx.Provider>
  )
}

function Splash({ text }: { text?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-forest-900 text-sand-100">
      <img src="/brand/logo-white.png" alt="Four Elements, Karjat" className="w-48 animate-pulse" />
      {text && <p className="text-sm text-sand-300">{text}</p>}
    </div>
  )
}

function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password })
    setBusy(false)
    if (error) setErr(error.message === 'Invalid login credentials' ? 'Wrong username or password' : error.message)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-forest-900">
      <div className="flex flex-1 flex-col items-center justify-end px-6 pb-10 pt-16 text-center text-sand-100">
        <img src="/brand/logo-white.png" alt="Four Elements, Karjat" className="w-60 max-w-[70vw]" />
        <div className="mt-6 h-px w-16 bg-sand-300/30" />
        <h1 className="mt-5 font-display text-2xl font-semibold">Store Room</h1>
        <p className="mt-1 text-sm text-sand-300">Inventory & consumption tracker</p>
      </div>
      <form onSubmit={submit} className="rounded-t-[32px] bg-sand-50 px-6 pt-8 pb-safe-10 md:mx-auto md:mb-16 md:w-full md:max-w-md md:rounded-[32px] md:pb-10">
        <h2 className="font-display text-xl font-semibold">Admin login</h2>
        <div className="mt-5 space-y-3">
          <label className="relative block">
            <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" autoCapitalize="none" autoCorrect="off" autoComplete="username"
              className="h-13 w-full rounded-2xl border border-sand-200 bg-white pl-11 pr-4 outline-none focus:border-forest-500 focus:ring-2 focus:ring-forest-100" />
          </label>
          <label className="relative block">
            <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" type={show ? 'text' : 'password'} autoComplete="current-password"
              className="h-13 w-full rounded-2xl border border-sand-200 bg-white pl-11 pr-12 outline-none focus:border-forest-500 focus:ring-2 focus:ring-forest-100" />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted" aria-label="Show password">
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </label>
        </div>
        {err && <p className="mt-3 text-sm font-medium text-red-700">{err}</p>}
        <Button type="submit" size="lg" className="mt-5 h-13 w-full" disabled={busy || !username || !password}>{busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
    </div>
  )
}
