import { useEffect, useRef, useState, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, type ButtonHTMLAttributes } from 'react'
import { Camera, ImagePlus, X, Trash2 } from 'lucide-react'
import { compressImage, cx, type StockStatus } from '../lib/utils'

// ---------- Button ----------
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
export function Button({ variant = 'primary', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg' }) {
  const v = {
    primary: 'bg-forest-700 text-white active:bg-forest-800 hover:bg-forest-800 shadow-sm',
    accent: 'bg-terra-500 text-white active:bg-terra-600 hover:bg-terra-600 shadow-sm',
    secondary: 'bg-white text-ink border border-sand-200 active:bg-sand-100 hover:bg-sand-100',
    ghost: 'text-ink active:bg-sand-100 hover:bg-sand-100',
    danger: 'bg-red-50 text-red-700 border border-red-200 active:bg-red-100 hover:bg-red-100',
  }[variant]
  const s = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-4 text-[15px]', lg: 'h-13 px-5 text-base' }[size]
  return <button {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none select-none', v, s, className)} />
}

export function IconButton({ className, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={cx('inline-flex h-10 w-10 items-center justify-center rounded-full text-muted active:bg-sand-200 hover:bg-sand-100 transition-colors', className)} />
}

// ---------- Form ----------
export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

const inputCls = 'w-full h-12 rounded-xl border border-sand-200 bg-white px-3.5 text-ink placeholder:text-muted/60 outline-none focus:border-forest-500 focus:ring-2 focus:ring-forest-100 transition'

export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(inputCls, p.className)} />
}
export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputCls, 'appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%278%27%3E%3Cpath d=%27M1 1l5 5 5-5%27 stroke=%27%236b756f%27 stroke-width=%271.6%27 fill=%27none%27/%3E%3C/svg%3E")] bg-no-repeat bg-[right_14px_center] pr-9', p.className)} />
}
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={cx(inputCls, 'h-auto min-h-20 py-3', p.className)} />
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between rounded-xl border border-sand-200 bg-white px-3.5 h-12">
      <span className="text-[15px]">{label}</span>
      <span className={cx('relative h-6 w-11 rounded-full transition-colors', checked ? 'bg-forest-500' : 'bg-sand-300')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-5.5' : 'left-0.5')} />
      </span>
    </button>
  )
}

// ---------- Sheet / Modal (bottom sheet on mobile, dialog on desktop) ----------
/** Touch devices: don't auto-focus inputs (the keyboard would cover the sheet before the user sees it). */
export const canAutoFocus = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches

/** Height of the on-screen keyboard (iOS doesn't resize the layout viewport for it). */
function useKeyboardInset(active: boolean) {
  const [vv, setVv] = useState<{ kb: number; h: number } | null>(null)
  useEffect(() => {
    const v = window.visualViewport
    if (!active || !v) return
    const update = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop))
      setVv(kb > 80 ? { kb, h: v.height } : null)
    }
    update()
    v.addEventListener('resize', update)
    v.addEventListener('scroll', update)
    return () => { v.removeEventListener('resize', update); v.removeEventListener('scroll', update) }
  }, [active])
  return vv
}

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const kb = useKeyboardInset(open)
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center md:justify-center">
      <div className="absolute inset-0 bg-forest-900/40 backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div style={kb ? { marginBottom: kb.kb, maxHeight: `calc(${kb.h}px - var(--sat) - 12px)` } : undefined}
        className="sheet-max-h relative flex w-full flex-col rounded-t-3xl bg-sand-50 shadow-2xl animate-sheet md:max-w-xl md:rounded-3xl">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-sand-300 md:hidden" />
        <div className="flex items-center justify-between px-5 pt-3 pb-2 md:pt-5">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <IconButton onClick={onClose} aria-label="Close"><X size={20} /></IconButton>
        </div>
        <div className={cx('flex-1 overflow-y-auto overscroll-contain px-5', footer || kb ? 'pb-4' : 'pb-safe-4')}>{children}</div>
        {footer && <div className={cx('border-t border-sand-200 bg-white/70 px-5 pt-3 md:rounded-b-3xl', kb ? 'pb-3' : 'pb-safe-3')}>{footer}</div>}
      </div>
    </div>
  )
}

// ---------- Image upload (camera or gallery) ----------
export function ImageUpload({ value, onChange, fallback, size = 96 }: { value?: string | null; onChange: (v: string | null) => void; fallback?: ReactNode; size?: number }) {
  const camRef = useRef<HTMLInputElement>(null)
  const galRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const onFile = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try { onChange(await compressImage(f)) } finally { setBusy(false) }
  }
  return (
    <div className="flex items-center gap-4">
      <div style={{ width: size, height: size }} className="relative shrink-0 overflow-hidden rounded-2xl border border-sand-200 bg-sand-100 flex items-center justify-center text-4xl">
        {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : fallback ?? <ImagePlus className="text-muted" />}
        {busy && <div className="absolute inset-0 bg-white/70 flex items-center justify-center text-xs">…</div>}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => camRef.current?.click()}><Camera size={16} />Camera</Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => galRef.current?.click()}><ImagePlus size={16} />Gallery</Button>
        </div>
        {value && <Button type="button" variant="ghost" size="sm" className="justify-start text-red-700" onClick={() => onChange(null)}><Trash2 size={15} />Remove image</Button>}
      </div>
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={galRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
    </div>
  )
}

// ---------- Display ----------
export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  return <div onClick={onClick} className={cx('rounded-2xl border border-sand-200 bg-white', onClick && 'cursor-pointer active:bg-sand-50', className)}>{children}</div>
}

export function Thumb({ image, icon, color, size = 44, rounded = 'rounded-xl' }: { image?: string | null; icon?: string; color?: string; size?: number; rounded?: string }) {
  return (
    <div style={{ width: size, height: size, background: image ? undefined : (color ? color + '1f' : '#f5efe4') }} className={cx('shrink-0 overflow-hidden flex items-center justify-center', rounded)}>
      {image ? <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" /> : <span style={{ fontSize: size * 0.48 }}>{icon ?? '📦'}</span>}
    </div>
  )
}

export function Chip({ color, children, active, onClick }: { color?: string; children: ReactNode; active?: boolean; onClick?: () => void }) {
  const style = color && !onClick ? { background: color + '1a', color } : undefined
  return (
    <span onClick={onClick} style={style}
      className={cx('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        onClick && 'cursor-pointer border h-9 px-3.5 text-[13px]',
        onClick && (active ? 'bg-forest-700 text-white border-forest-700' : 'bg-white border-sand-200 text-ink'),
        !onClick && !color && 'bg-sand-100 text-muted')}>
      {children}
    </span>
  )
}

const statusMeta: Record<StockStatus, { label: string; cls: string }> = {
  out: { label: 'Out of stock', cls: 'bg-red-100 text-red-700' },
  low: { label: 'Low', cls: 'bg-amber-100 text-amber-800' },
  ok: { label: 'In stock', cls: 'bg-forest-50 text-forest-700' },
  over: { label: 'Overstock', cls: 'bg-sky-50 text-sky-700' },
}
export function StatusBadge({ status }: { status: StockStatus }) {
  const m = statusMeta[status]
  return <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', m.cls)}>{m.label}</span>
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-sand-100 text-3xl text-muted">{icon}</div>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 px-4 pt-4 pb-3 md:px-8 md:pt-8">
      <div className="min-w-0">
        <h1 className="font-display text-[26px] leading-tight font-semibold md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-0.5 truncate text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  )
}

export function SearchBar({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? 'Search'} type="search"
        className="h-12 w-full rounded-2xl border border-sand-200 bg-white pl-11 pr-4 outline-none focus:border-forest-500 focus:ring-2 focus:ring-forest-100" />
    </div>
  )
}

// ---------- Toast ----------
let toastFn: ((msg: string, tone?: 'ok' | 'err') => void) | null = null
export const toast = (msg: string, tone: 'ok' | 'err' = 'ok') => toastFn?.(msg, tone)
export function ToastHost() {
  const [t, setT] = useState<{ msg: string; tone: 'ok' | 'err'; k: number } | null>(null)
  useEffect(() => {
    toastFn = (msg, tone = 'ok') => setT({ msg, tone, k: Date.now() })
    return () => { toastFn = null }
  }, [])
  useEffect(() => {
    if (!t) return
    const h = setTimeout(() => setT(null), 2600)
    return () => clearTimeout(h)
  }, [t])
  if (!t) return null
  return (
    <div key={t.k} className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-8">
      <div className={cx('animate-pop rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg', t.tone === 'ok' ? 'bg-forest-800' : 'bg-red-700')}>{t.msg}</div>
    </div>
  )
}

export function confirmAction(msg: string) {
  return window.confirm(msg)
}
