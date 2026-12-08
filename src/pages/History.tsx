import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, History as HistoryIcon, Trash2 } from 'lucide-react'
import { db, deleteTransaction, type Item, type Transaction } from '../lib/db'
import { useCategoryTree, useItems, useSettings, useSuppliers } from '../lib/hooks'
import { Button, Card, Chip, Empty, PageHeader, Select, Thumb, confirmAction, toast } from '../components/ui'
import { TX_META, type TxType } from '../lib/constants'
import { DAY, downloadFile, fmtDate, fmtDateShort, fmtINR, fmtNum, startOfDay, toCSV, cx } from '../lib/utils'

const NONE: never[] = []

const RANGES = [
  { k: 1, label: 'Today' }, { k: 7, label: '7 days' }, { k: 30, label: '30 days' }, { k: 90, label: '90 days' }, { k: 3650, label: 'All' },
]

export default function History() {
  const [type, setType] = useState<TxType | 'all'>('all')
  const [range, setRange] = useState(7)
  const [dept, setDept] = useState('')
  const items = useItems()
  const suppliers = useSuppliers()
  const settings = useSettings()
  const { byId } = useCategoryTree()
  const from = startOfDay() - (range - 1) * DAY
  const txs = useLiveQuery(() => db.transactions.where('date').aboveOrEqual(from).reverse().sortBy('date'), [from]) ?? NONE
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const supById = useMemo(() => new Map(suppliers.map((s) => [s.id, s.name])), [suppliers])

  const rows = txs.filter((t) => (type === 'all' || t.type === type) && (!dept || t.department === dept))
  const sum = rows.reduce((s, t) => s + t.total + t.gstAmount, 0)

  // group by day for a phone-friendly list
  const groups = useMemo(() => {
    const m = new Map<number, Transaction[]>()
    for (const t of rows.slice(0, 500)) {
      const d = startOfDay(t.date)
      m.set(d, [...(m.get(d) ?? []), t])
    }
    return [...m]
  }, [rows])

  const exportCsv = () => {
    downloadFile(`stock-log-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(rows.map((t) => {
      const it = itemById.get(t.itemId)
      return {
        Date: fmtDate(t.date), Type: TX_META[t.type].short, Item: it?.name ?? '', Category: it ? byId.get(it.categoryId)?.name ?? '' : '',
        Qty: t.qty, Unit: it?.unit ?? '', 'Rate (₹)': t.unitCost.toFixed(2), 'Value (₹)': t.total.toFixed(2), 'GST (₹)': t.gstAmount.toFixed(2),
        Department: t.department ?? '', Supplier: t.supplierId ? supById.get(t.supplierId) ?? '' : '', Invoice: t.invoiceNo ?? '',
        Expiry: t.expiryDate ? fmtDate(t.expiryDate) : '', Reason: t.reason ?? '', Note: t.note ?? '',
      }
    })), 'text/csv')
  }

  return (
    <div>
      <PageHeader title="Stock log" subtitle={`${rows.length} entries · ${fmtINR(sum)}`}
        actions={<Button variant="secondary" size="sm" onClick={exportCsv} disabled={!rows.length}><Download size={16} />CSV</Button>} />
      <div className="space-y-2 px-4 md:px-8">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none md:mx-0 md:px-0">
          {RANGES.map((r) => <Chip key={r.k} active={range === r.k} onClick={() => setRange(r.k)}>{r.label}</Chip>)}
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none md:mx-0 md:px-0">
          <Chip active={type === 'all'} onClick={() => setType('all')}>All types</Chip>
          {(Object.keys(TX_META) as TxType[]).map((k) => <Chip key={k} active={type === k} onClick={() => setType(k)}>{TX_META[k].short}</Chip>)}
        </div>
        {(type === 'all' || type === 'issue') && (
          <Select value={dept} onChange={(e) => setDept(e.target.value)} className="h-11">
            <option value="">All departments</option>{settings.departments.map((d) => <option key={d}>{d}</option>)}
          </Select>
        )}
      </div>
      <div className="mt-3 space-y-4 px-4 md:px-8">
        {groups.length === 0 && <Card><Empty icon={<HistoryIcon />} title="No entries" text="Purchases, issues, wastage and stock counts will show up here." /></Card>}
        {groups.map(([day, list]) => (
          <div key={day}>
            <div className="mb-1.5 flex justify-between px-1 text-xs font-medium text-muted">
              <span>{startOfDay() === day ? 'Today' : startOfDay() - DAY === day ? 'Yesterday' : fmtDate(day)}</span>
              <span>{list.length} entries</span>
            </div>
            <Card className="divide-y divide-sand-100">
              {list.map((t) => {
                const it = itemById.get(t.itemId)
                return <TxRow key={t.id} t={t} item={it} showItem catIcon={it ? byId.get(it.categoryId)?.icon : undefined} catColor={it ? byId.get(it.categoryId)?.color : undefined}
                  supplierName={t.supplierId ? supById.get(t.supplierId) : undefined}
                  onDelete={async () => { if (confirmAction('Delete this entry? Stock will be reversed.')) { await deleteTransaction(t.id); toast('Entry deleted') } }} />
              })}
            </Card>
          </div>
        ))}
        {rows.length > 500 && <p className="text-center text-xs text-muted">Showing latest 500. Export CSV for full list.</p>}
      </div>
    </div>
  )
}

export function TxRow({ t, item, showItem, catIcon, catColor, supplierName, onDelete }: {
  t: Transaction; item?: Item; showItem?: boolean; catIcon?: string; catColor?: string; supplierName?: string; onDelete: () => void
}) {
  const meta = TX_META[t.type]
  const signed = t.type === 'adjustment' ? t.qty : meta.sign * t.qty
  const detail = [
    t.department, supplierName, t.invoiceNo && `#${t.invoiceNo}`, t.reason, t.expiryDate && `exp ${fmtDateShort(t.expiryDate)}`, t.note,
  ].filter(Boolean).join(' · ')
  return (
    <div className="group flex items-center gap-3 px-3 py-2.5">
      {showItem && item ? (
        <Link to={`/items/${item.id}`}><Thumb image={item.image} icon={catIcon} color={catColor} size={40} /></Link>
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold" style={{ background: meta.color + '1a', color: meta.color }}>{meta.short.slice(0, 3).toUpperCase()}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {showItem && <span className="truncate font-medium">{item?.name ?? 'Deleted item'}</span>}
          <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: meta.color + '1a', color: meta.color }}>{meta.short}</span>
          {!showItem && <span className="text-xs text-muted">{fmtDate(t.date)}</span>}
        </div>
        {detail && <div className="truncate text-xs text-muted">{detail}</div>}
      </div>
      <div className="text-right">
        <div className={cx('font-semibold tabular-nums', signed > 0 ? 'text-forest-600' : 'text-ink')}>{signed > 0 ? '+' : ''}{fmtNum(signed)} <span className="text-xs font-normal text-muted">{item?.unit}</span></div>
        <div className="text-xs text-muted tabular-nums">{fmtINR(t.total + t.gstAmount)}</div>
      </div>
      <button onClick={onDelete} aria-label="Delete entry" className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted/60 hover:text-red-600 active:bg-red-50">
        <Trash2 size={16} />
      </button>
    </div>
  )
}
