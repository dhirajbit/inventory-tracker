import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, ClipboardCheck, Pencil, Trash, Trash2 } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { db, deleteItem, deleteTransaction } from '../lib/db'
import { useCategoryTree, useLabels, useSuppliers } from '../lib/hooks'
import { Card, Chip, IconButton, StatusBadge, Thumb, confirmAction, toast } from '../components/ui'
import { ItemForm } from '../components/ItemForm'
import { useStockSheet } from '../components/StockSheet'
import { TX_META } from '../lib/constants'
import { DAY, fmtDate, fmtDateShort, fmtINR, fmtINR2, fmtNum, startOfDay, stockStatus } from '../lib/utils'
import { AXIS, SERIES } from '../lib/chartTheme'
import { TxRow } from './History'

const NONE: never[] = []

export default function ItemDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const item = useLiveQuery(() => db.items.get(id!), [id])
  const txs = useLiveQuery(() => db.transactions.where('itemId').equals(id!).reverse().sortBy('date'), [id]) ?? NONE
  const { byId, rootOf } = useCategoryTree()
  const labels = useLabels()
  const suppliers = useSuppliers()
  const openStock = useStockSheet()
  const [editing, setEditing] = useState(false)

  const usage = useMemo(() => {
    const from = startOfDay() - 29 * DAY
    const days = Array.from({ length: 30 }, (_, i) => ({ d: from + i * DAY, qty: 0 }))
    let total = 0
    for (const t of txs) {
      if (t.type !== 'issue' || t.date < from) continue
      const idx = Math.floor((startOfDay(t.date) - from) / DAY)
      if (days[idx]) days[idx].qty += t.qty
      total += t.qty
    }
    return { days, avg: total / 30 }
  }, [txs])

  if (item === undefined) return null
  if (item === null || !item) return <div className="p-8 text-center text-muted">Item not found</div>

  const cat = byId.get(item.categoryId)
  const root = rootOf(item.categoryId)
  const st = stockStatus(item.currentStock, item.reorderLevel, item.parLevel)
  const daysLeft = usage.avg > 0 ? item.currentStock / usage.avg : Infinity
  const supplier = suppliers.find((s) => s.id === item.supplierId)
  const lastPurchase = txs.find((t) => t.type === 'purchase')

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between px-2 pt-2 md:px-6 md:pt-6">
        <IconButton onClick={() => nav(-1)} aria-label="Back"><ArrowLeft size={22} /></IconButton>
        <div className="flex gap-1">
          <IconButton onClick={() => setEditing(true)} aria-label="Edit"><Pencil size={19} /></IconButton>
          <IconButton aria-label="Delete" onClick={async () => {
            if (!confirmAction(`Delete "${item.name}" and all its stock history?`)) return
            await deleteItem(item.id); toast('Item deleted'); nav('/items', { replace: true })
          }}><Trash2 size={19} /></IconButton>
        </div>
      </div>

      <div className="px-4 md:px-8">
        <div className="flex items-start gap-4">
          <Thumb image={item.image ?? cat?.image ?? root?.image} icon={cat?.icon} color={cat?.color} size={84} rounded="rounded-2xl" />
          <div className="min-w-0 flex-1 pt-1">
            <h1 className="font-display text-2xl leading-tight font-semibold">{item.name}</h1>
            <p className="mt-0.5 text-sm text-muted">{root && root.id !== cat?.id ? `${root.name} › ` : ''}{cat?.name}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <StatusBadge status={st} />
              {!item.active && <Chip>Inactive</Chip>}
              {item.labelIds.map((l) => labels.find((x) => x.id === l)).filter(Boolean).map((l) => <Chip key={l!.id} color={l!.color}>{l!.icon} {l!.name}</Chip>)}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <Stat label="In stock" value={`${fmtNum(item.currentStock)}`} unit={item.unit} />
          <Stat label="Value" value={fmtINR(Math.max(0, item.currentStock) * item.avgCost)} />
          <Stat label="Lasts" value={Number.isFinite(daysLeft) ? `${Math.max(0, Math.floor(daysLeft))}` : '—'} unit={Number.isFinite(daysLeft) ? 'days' : ''} />
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <Action icon={<ArrowDownToLine size={20} />} label="Purchase" color={TX_META.purchase.color} onClick={() => openStock({ type: 'purchase', itemId: item.id })} />
          <Action icon={<ArrowUpFromLine size={20} />} label="Issue" color={TX_META.issue.color} onClick={() => openStock({ type: 'issue', itemId: item.id })} />
          <Action icon={<Trash size={20} />} label="Wastage" color={TX_META.wastage.color} onClick={() => openStock({ type: 'wastage', itemId: item.id })} />
          <Action icon={<ClipboardCheck size={20} />} label="Count" color={TX_META.adjustment.color} onClick={() => openStock({ type: 'adjustment', itemId: item.id })} />
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="p-4">
            <h3 className="font-semibold">Daily usage · last 30 days</h3>
            <p className="text-xs text-muted">Avg {fmtNum(usage.avg)} {item.unit}/day</p>
            <div className="mt-2 h-32">
              <ResponsiveContainer>
                <BarChart data={usage.days} margin={{ top: 4, right: 0, left: 0, bottom: 0 }} barCategoryGap={2}>
                  <XAxis dataKey="d" tickFormatter={fmtDateShort} tick={AXIS} axisLine={false} tickLine={false} minTickGap={30} />
                  <Tooltip cursor={{ fill: '#f5efe4' }} labelFormatter={(v) => fmtDateShort(Number(v))} formatter={(v) => [`${fmtNum(Number(v))} ${item.unit}`, 'Issued']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #eadfcc', fontSize: 12 }} />
                  <Bar dataKey="qty" fill={SERIES[1]} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 font-semibold">Details</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              <Info k="Avg cost" v={`${fmtINR2(item.avgCost)} / ${item.unit}`} />
              <Info k="GST" v={`${item.gstRate}%`} />
              <Info k="Reorder at" v={`${fmtNum(item.reorderLevel)} ${item.unit}`} />
              <Info k="Par level" v={`${fmtNum(item.parLevel)} ${item.unit}`} />
              <Info k="Location" v={item.location} />
              <Info k="Supplier" v={supplier?.name ?? '—'} />
              {item.sku && <Info k="SKU" v={item.sku} />}
              {item.hsn && <Info k="HSN" v={item.hsn} />}
              {item.perishable && <Info k="Shelf life" v={item.shelfLifeDays ? `${item.shelfLifeDays} days` : 'Perishable'} />}
              {lastPurchase && <Info k="Last bought" v={`${fmtDate(lastPurchase.date)} @ ${fmtINR2(lastPurchase.unitCost)}`} />}
            </dl>
            {item.notes && <p className="mt-3 rounded-xl bg-sand-50 p-3 text-sm text-muted">{item.notes}</p>}
          </Card>
        </div>

        <h3 className="mt-6 mb-2 font-semibold">Stock history</h3>
        {txs.length === 0 ? <p className="text-sm text-muted">No movements yet.</p> : (
          <Card className="divide-y divide-sand-100">
            {txs.slice(0, 100).map((t) => (
              <TxRow key={t.id} t={t} item={item} supplierName={suppliers.find((s) => s.id === t.supplierId)?.name}
                onDelete={async () => { if (confirmAction('Delete this entry? Stock will be reversed.')) { await deleteTransaction(t.id); toast('Entry deleted') } }} />
            ))}
          </Card>
        )}
        {txs.length > 100 && <p className="mt-2 text-center text-xs text-muted">Showing latest 100 of {txs.length}</p>}
      </div>

      {editing && <ItemForm item={item} onClose={() => setEditing(false)} />}
    </div>
  )
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-2xl border border-sand-200 bg-white p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 truncate text-lg font-semibold tabular-nums">{value} {unit && <span className="text-xs font-normal text-muted">{unit}</span>}</div>
    </div>
  )
}

function Action({ icon, label, color, onClick }: { icon: React.ReactNode; label: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 rounded-2xl border border-sand-200 bg-white py-3 text-xs font-medium active:bg-sand-100">
      <span style={{ color }}>{icon}</span>{label}
    </button>
  )
}

function Info({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
}

