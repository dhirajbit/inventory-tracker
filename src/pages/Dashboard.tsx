import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { AlertTriangle, CalendarClock, IndianRupee, PackageX, ShoppingCart, Sparkles, TrendingDown, Utensils, ChevronRight } from 'lucide-react'
import { db } from '../lib/db'
import { useCategoryTree, useItems, useSettings } from '../lib/hooks'
import { loadSampleData } from '../lib/sample'
import { Button, Card, Chip, Empty, Thumb, StatusBadge, toast } from '../components/ui'
import { useStockSheet } from '../components/StockSheet'
import { DAY, daysUntil, fmtDateShort, fmtINR, fmtINRShort, fmtNum, startOfDay, stockStatus, cx } from '../lib/utils'
import { AXIS, GRID, SERIES, foldTop } from '../lib/chartTheme'

const NONE: never[] = []

const PERIODS = [
  { k: '7', label: '7 days' },
  { k: '30', label: '30 days' },
  { k: 'mtd', label: 'This month' },
  { k: '90', label: '90 days' },
] as const
type PeriodKey = (typeof PERIODS)[number]['k']

function periodStart(k: PeriodKey) {
  if (k === 'mtd') { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime() }
  return startOfDay() - (Number(k) - 1) * DAY
}

export default function Dashboard() {
  const [period, setPeriod] = useState<PeriodKey>('30')
  const from = periodStart(period)
  const items = useItems()
  const settings = useSettings()
  const { byId: catById, rootOf } = useCategoryTree()
  const openStock = useStockSheet()
  const nav = useNavigate()
  const txs = useLiveQuery(() => db.transactions.where('date').aboveOrEqual(from).toArray(), [from]) ?? NONE
  const expiring = useLiveQuery(async () => {
    const horizon = Date.now() + settings.expiryAlertDays * DAY
    return db.transactions.where('type').equals('purchase').filter((t) => !!t.expiryDate && t.expiryDate <= horizon && t.expiryDate >= startOfDay() - 2 * DAY).toArray()
  }, [settings.expiryAlertDays]) ?? NONE
  const [loading, setLoading] = useState(false)

  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])

  const a = useMemo(() => {
    let purchases = 0, purchaseGst = 0, consumption = 0, wastage = 0
    const days = Math.max(1, Math.round((startOfDay() - from) / DAY) + 1)
    const trend = Array.from({ length: days }, (_, i) => ({ d: from + i * DAY, purchase: 0, consumption: 0 }))
    const byDept = new Map<string, number>()
    const byCat = new Map<string, number>()
    const byItem = new Map<string, number>()
    const byReason = new Map<string, number>()
    for (const t of txs) {
      const idx = Math.min(days - 1, Math.max(0, Math.floor((startOfDay(t.date) - from) / DAY)))
      if (t.type === 'purchase') {
        purchases += t.total; purchaseGst += t.gstAmount
        trend[idx].purchase += t.total + t.gstAmount
        const it = itemById.get(t.itemId)
        const root = it ? rootOf(it.categoryId) : undefined
        if (root) byCat.set(root.id, (byCat.get(root.id) ?? 0) + t.total + t.gstAmount)
      } else if (t.type === 'issue') {
        consumption += t.total
        trend[idx].consumption += t.total
        byDept.set(t.department ?? 'Unassigned', (byDept.get(t.department ?? 'Unassigned') ?? 0) + t.total)
        byItem.set(t.itemId, (byItem.get(t.itemId) ?? 0) + t.total)
      } else if (t.type === 'wastage') {
        wastage += t.total
        byReason.set(t.reason ?? 'Other', (byReason.get(t.reason ?? 'Other') ?? 0) + t.total)
      }
    }
    const active = items.filter((i) => i.active)
    const stockValue = active.reduce((s, i) => s + Math.max(i.currentStock, 0) * i.avgCost, 0)
    const low = active.filter((i) => ['out', 'low'].includes(stockStatus(i.currentStock, i.reorderLevel, i.parLevel)))
      .sort((x, y) => x.currentStock / (x.reorderLevel || 1) - y.currentStock / (y.reorderLevel || 1))
    const deptRows = foldTop([...byDept].map(([name, value]) => ({ name, value })))
    const catRows = foldTop([...byCat].map(([id, value]) => ({ name: catById.get(id)?.name ?? '—', icon: catById.get(id)?.icon, value })), 7)
    const topItems = [...byItem].map(([id, value]) => ({ item: itemById.get(id), value })).filter((r) => r.item).sort((x, y) => y.value - x.value).slice(0, 8)
    const reasons = [...byReason].map(([name, value]) => ({ name, value })).sort((x, y) => y.value - x.value)
    return { purchases, purchaseGst, consumption, wastage, trend, stockValue, low, deptRows, catRows, topItems, reasons, activeCount: active.length }
  }, [txs, items, itemById, catById, rootOf, from])

  const expiringRows = useMemo(() => {
    // only show batches whose item still has stock
    return expiring.map((t) => ({ t, item: itemById.get(t.itemId) })).filter((r) => r.item && r.item.currentStock > 0)
      .sort((x, y) => (x.t.expiryDate ?? 0) - (y.t.expiryDate ?? 0)).slice(0, 8)
  }, [expiring, itemById])

  if (items.length === 0) {
    return (
      <div className="px-4 pt-6 md:px-8">
        <Hero name={settings.resortName} />
        <Card className="mt-4">
          <Empty icon={<Sparkles />} title="Your store room is empty"
            text="Add your first items, or load 90 days of realistic demo data for an Indian resort to explore the dashboard."
            action={
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button onClick={() => nav('/items?new=1')}>Add first item</Button>
                <Button variant="secondary" disabled={loading} onClick={async () => { setLoading(true); try { await loadSampleData(); toast('Demo data loaded') } catch (e) { toast((e as Error).message, 'err') } finally { setLoading(false) } }}>
                  {loading ? 'Uploading demo data…' : 'Load demo data'}
                </Button>
              </div>
            } />
        </Card>
      </div>
    )
  }

  const wastePct = a.consumption > 0 ? (a.wastage / (a.consumption + a.wastage)) * 100 : 0

  return (
    <div className="px-4 pt-4 md:px-8 md:pt-8">
      <Hero name={settings.resortName} />

      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 scrollbar-none md:mx-0 md:px-0">
        {PERIODS.map((p) => <Chip key={p.k} active={period === p.k} onClick={() => setPeriod(p.k)}>{p.label}</Chip>)}
      </div>

      {/* KPI tiles */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<IndianRupee size={18} />} label="Stock value" value={fmtINRShort(a.stockValue)} sub={`${a.activeCount} active items`} tone="forest" />
        <Kpi icon={<ShoppingCart size={18} />} label="Purchases" value={fmtINRShort(a.purchases + a.purchaseGst)} sub={`GST ${fmtINRShort(a.purchaseGst)}`} />
        <Kpi icon={<Utensils size={18} />} label="Consumption" value={fmtINRShort(a.consumption)} sub={`~${fmtINRShort(a.consumption / Math.max(1, a.trend.length))}/day`} />
        <Kpi icon={<TrendingDown size={18} />} label="Wastage" value={fmtINRShort(a.wastage)} sub={`${wastePct.toFixed(1)}% of usage`} tone={wastePct > 5 ? 'red' : undefined} />
      </div>

      {/* Alerts */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <AlertTile icon={<PackageX size={20} />} n={a.low.length} label="Low / out of stock" onClick={() => nav('/items?status=low')} tone="amber" />
        <AlertTile icon={<CalendarClock size={20} />} n={expiringRows.length} label={`Expiring in ${settings.expiryAlertDays}d`} onClick={() => document.getElementById('expiring')?.scrollIntoView({ behavior: 'smooth' })} tone="red" />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {/* Trend */}
        <Card className="p-4 lg:col-span-2">
          <SectionTitle title="Purchases vs consumption" sub="Daily ₹ value" />
          <Legend rows={[{ name: 'Purchases (incl. GST)', color: SERIES[0] }, { name: 'Consumption', color: SERIES[1] }]} />
          <div className="mt-2 h-56 md:h-64">
            <ResponsiveContainer>
              <AreaChart data={a.trend} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SERIES[0]} stopOpacity={0.22} /><stop offset="1" stopColor={SERIES[0]} stopOpacity={0} /></linearGradient>
                  <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SERIES[1]} stopOpacity={0.22} /><stop offset="1" stopColor={SERIES[1]} stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="d" tickFormatter={fmtDateShort} tick={AXIS} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis tickFormatter={fmtINRShort} tick={AXIS} axisLine={false} tickLine={false} width={52} />
                <Tooltip content={<TrendTip />} cursor={{ stroke: '#6b756f', strokeDasharray: '3 3' }} />
                <Area type="monotone" dataKey="purchase" name="Purchases" stroke={SERIES[0]} strokeWidth={2} fill="url(#gP)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} />
                <Area type="monotone" dataKey="consumption" name="Consumption" stroke={SERIES[1]} strokeWidth={2} fill="url(#gC)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Department donut */}
        <Card className="p-4">
          <SectionTitle title="Consumption by department" sub={fmtINR(a.consumption)} />
          {a.deptRows.length === 0 ? <NoData /> : (
            <>
              <div className="relative h-48">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={a.deptRows} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={1.5} stroke="#fff" strokeWidth={2}>
                      {a.deptRows.map((r) => <Cell key={r.name} fill={r.color} />)}
                    </Pie>
                    <Tooltip content={<ValueTip total={a.consumption} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1.5">
                {a.deptRows.map((r) => (
                  <li key={r.name} className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: r.color }} />
                    <span className="flex-1 truncate">{r.name}</span>
                    <span className="tabular-nums text-muted">{((r.value / (a.consumption || 1)) * 100).toFixed(0)}%</span>
                    <span className="w-16 text-right tabular-nums font-medium">{fmtINRShort(r.value)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        {/* Spend by category */}
        <Card className="p-4 lg:col-span-2">
          <SectionTitle title="Spend by category" sub="Purchases incl. GST" />
          {a.catRows.length === 0 ? <NoData /> : (
            <div style={{ height: a.catRows.length * 38 + 10 }}>
              <ResponsiveContainer>
                <BarChart data={a.catRows} layout="vertical" margin={{ top: 0, right: 56, left: 0, bottom: 0 }} barCategoryGap={8}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" tick={{ ...AXIS, fill: '#1f2a24', fontSize: 12 }} axisLine={false} tickLine={false} width={150}
                    tickFormatter={(v: string) => (v.length > 22 ? v.slice(0, 21) + '…' : v)} />
                  <Tooltip content={<ValueTip total={a.purchases + a.purchaseGst} />} cursor={{ fill: '#f5efe4' }} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} fill={SERIES[0]}
                    label={{ position: 'right', formatter: (v: unknown) => fmtINRShort(Number(v)), fontSize: 11, fill: '#6b756f' }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Wastage reasons */}
        <Card className="p-4">
          <SectionTitle title="Wastage by reason" sub={fmtINR(a.wastage)} />
          {a.reasons.length === 0 ? <NoData text="No wastage recorded 🎉" /> : (
            <ul className="space-y-3 pt-1">
              {a.reasons.map((r) => (
                <li key={r.name}>
                  <div className="mb-1 flex justify-between text-sm"><span>{r.name}</span><span className="font-medium tabular-nums">{fmtINR(r.value)}</span></div>
                  <div className="h-2 rounded-full bg-sand-100"><div className="h-2 rounded-full bg-red-500/80" style={{ width: `${(r.value / (a.reasons[0].value || 1)) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Top consumed */}
        <Card className="p-4 lg:col-span-2">
          <SectionTitle title="Top consumed items" sub="By ₹ value" />
          {a.topItems.length === 0 ? <NoData /> : (
            <ul className="divide-y divide-sand-100">
              {a.topItems.map(({ item, value }, i) => {
                const c = catById.get(item!.categoryId)
                return (
                  <li key={item!.id}>
                    <Link to={`/items/${item!.id}`} className="flex items-center gap-3 py-2.5">
                      <span className="w-4 text-sm text-muted tabular-nums">{i + 1}</span>
                      <Thumb image={item!.image} icon={c?.icon} color={c?.color} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-medium">{item!.name}</div>
                        <div className="h-1.5 mt-1 rounded-full bg-sand-100"><div className="h-1.5 rounded-full" style={{ background: SERIES[1], width: `${(value / a.topItems[0].value) * 100}%` }} /></div>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{fmtINRShort(value)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        {/* Reorder list */}
        <Card className="p-4">
          <SectionTitle title="Reorder now" sub={`${a.low.length} items at or below reorder level`} />
          {a.low.length === 0 ? <NoData text="All stocked up ✅" /> : (
            <ul className="divide-y divide-sand-100">
              {a.low.slice(0, 8).map((i) => {
                const c = catById.get(i.categoryId)
                return (
                  <li key={i.id} className="flex items-center gap-3 py-2.5">
                    <Thumb image={i.image} icon={c?.icon} color={c?.color} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium">{i.name}</div>
                      <div className="flex items-center gap-1.5 text-xs text-muted"><StatusBadge status={stockStatus(i.currentStock, i.reorderLevel, i.parLevel)} /> {fmtNum(i.currentStock)}/{fmtNum(i.parLevel)} {i.unit}</div>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => openStock({ type: 'purchase', itemId: i.id })}>Buy</Button>
                  </li>
                )
              })}
              {a.low.length > 8 && <li className="pt-2"><Link to="/items?status=low" className="flex items-center text-sm font-medium text-forest-600">View all {a.low.length}<ChevronRight size={16} /></Link></li>}
            </ul>
          )}
        </Card>

        {/* Expiring */}
        <Card className="p-4 lg:col-span-3" >
          <div id="expiring" className="scroll-mt-4" />
          <SectionTitle title="Expiring soon" sub={`Perishable batches expiring within ${settings.expiryAlertDays} days`} />
          {expiringRows.length === 0 ? <NoData text="Nothing expiring soon" /> : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {expiringRows.map(({ t, item }) => {
                const d = daysUntil(t.expiryDate!)
                const c = catById.get(item!.categoryId)
                return (
                  <li key={t.id} className="flex items-center gap-3 rounded-xl bg-sand-50 p-2.5">
                    <Thumb image={item!.image} icon={c?.icon} color={c?.color} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{item!.name}</div>
                      <div className={cx('text-xs font-medium', d <= 0 ? 'text-red-700' : d <= 2 ? 'text-amber-700' : 'text-muted')}>
                        <AlertTriangle size={11} className="mr-1 inline" />{d < 0 ? `Expired ${-d}d ago` : d === 0 ? 'Expires today' : `In ${d} day${d > 1 ? 's' : ''}`} · {fmtDateShort(t.expiryDate!)}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

function Hero({ name }: { name: string }) {
  const h = new Date().getHours()
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-muted">{greet} · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="font-display text-[26px] leading-tight font-semibold md:text-3xl">{name}</h1>
      </div>
      <img src="/icon-rounded-128.png" alt="" className="h-11 w-11 rounded-xl md:hidden" />
    </div>
  )
}

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub?: string; tone?: 'forest' | 'red' }) {
  return (
    <div className={cx('rounded-2xl border p-3.5', tone === 'forest' ? 'border-forest-800 bg-forest-800 text-white' : 'border-sand-200 bg-white')}>
      <div className={cx('flex items-center gap-1.5 text-[13px]', tone === 'forest' ? 'text-forest-100' : 'text-muted')}>{icon}{label}</div>
      <div className={cx('mt-1.5 text-2xl font-semibold tabular-nums tracking-tight', tone === 'red' && 'text-red-700')}>{value}</div>
      {sub && <div className={cx('mt-0.5 text-xs', tone === 'forest' ? 'text-forest-100/80' : 'text-muted')}>{sub}</div>}
    </div>
  )
}

function AlertTile({ icon, n, label, onClick, tone }: { icon: React.ReactNode; n: number; label: string; onClick: () => void; tone: 'amber' | 'red' }) {
  const on = n > 0
  return (
    <button onClick={onClick} className={cx('flex items-center gap-3 rounded-2xl border p-3.5 text-left',
      on ? (tone === 'amber' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-red-200 bg-red-50 text-red-900') : 'border-sand-200 bg-white text-muted')}>
      {icon}
      <div><div className="text-xl font-semibold tabular-nums leading-none">{n}</div><div className="mt-1 text-xs">{label}</div></div>
    </button>
  )
}

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return <div className="mb-2"><h3 className="font-semibold">{title}</h3>{sub && <p className="text-xs text-muted">{sub}</p>}</div>
}

function Legend({ rows }: { rows: { name: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {rows.map((r) => <span key={r.name} className="flex items-center gap-1.5 text-xs text-muted"><span className="h-0.5 w-4 rounded" style={{ background: r.color, height: 2 }} />{r.name}</span>)}
    </div>
  )
}

function NoData({ text = 'No data for this period' }: { text?: string }) {
  return <p className="py-8 text-center text-sm text-muted">{text}</p>
}

type TipProps = { active?: boolean; payload?: { name?: string; value?: number; color?: string; payload?: Record<string, unknown> }[]; label?: number }

function TrendTip({ active, payload, label }: TipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-sand-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-medium">{fmtDateShort(Number(label))}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}<span className="ml-auto pl-3 font-semibold tabular-nums">{fmtINR(Number(p.value))}</span></div>
      ))}
    </div>
  )
}

function ValueTip({ active, payload, total }: TipProps & { total: number }) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  const v = Number(p.value)
  return (
    <div className="rounded-xl border border-sand-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="font-medium">{String(p.payload?.name ?? p.name)}</div>
      <div className="tabular-nums">{fmtINR(v)} · {total ? ((v / total) * 100).toFixed(1) : 0}%</div>
    </div>
  )
}
