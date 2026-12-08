import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Trash, Undo2, ClipboardCheck, Search } from 'lucide-react'
import { Sheet, Button, Field, Input, Select, Textarea, Thumb, toast, canAutoFocus } from './ui'
import { recordTransaction, round } from '../lib/db'
import { useCategoryTree, useItems, useSettings, useSuppliers } from '../lib/hooks'
import { TX_META, WASTAGE_REASONS, GST_RATES, type TxType } from '../lib/constants'
import { cx, fmtINR2, fmtNum, fromInputDate, toInputDate, DAY } from '../lib/utils'

type OpenArgs = { type?: TxType; itemId?: string }
const Ctx = createContext<(a?: OpenArgs) => void>(() => {})
export const useStockSheet = () => useContext(Ctx)

const TYPES: { t: TxType; icon: ReactNode }[] = [
  { t: 'purchase', icon: <ArrowDownToLine size={18} /> },
  { t: 'issue', icon: <ArrowUpFromLine size={18} /> },
  { t: 'wastage', icon: <Trash size={18} /> },
  { t: 'return', icon: <Undo2 size={18} /> },
  { t: 'adjustment', icon: <ClipboardCheck size={18} /> },
]

export function StockSheetProvider({ children }: { children: ReactNode }) {
  const [args, setArgs] = useState<OpenArgs | null>(null)
  const open = useCallback((a?: OpenArgs) => setArgs(a ?? {}), [])
  return (
    <Ctx.Provider value={open}>
      {children}
      {args && <StockEntry initial={args} onClose={() => setArgs(null)} />}
    </Ctx.Provider>
  )
}

function StockEntry({ initial, onClose }: { initial: OpenArgs; onClose: () => void }) {
  const items = useItems()
  const suppliers = useSuppliers()
  const settings = useSettings()
  const { byId: catById } = useCategoryTree()
  const [type, setType] = useState<TxType>(initial.type ?? 'issue')
  const [itemId, setItemId] = useState(initial.itemId ?? '')
  const [q, setQ] = useState('')
  const [qty, setQty] = useState('')
  const [counted, setCounted] = useState('')
  const [unitCost, setUnitCost] = useState('')
  const [gst, setGst] = useState<number | ''>('')
  const [date, setDate] = useState(toInputDate(Date.now()))
  const [dept, setDept] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [invoice, setInvoice] = useState('')
  const [expiry, setExpiry] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const item = items.find((i) => i.id === itemId)

  useEffect(() => {
    if (!item) return
    setUnitCost(item.avgCost ? String(round(item.avgCost, 2)) : '')
    setGst(item.gstRate)
    setSupplierId(item.supplierId ?? '')
    if (item.perishable && item.shelfLifeDays) setExpiry(toInputDate(Date.now() + item.shelfLifeDays * DAY))
    else setExpiry('')
  }, [item?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    const list = s ? items.filter((i) => i.name.toLowerCase().includes(s) || i.sku?.toLowerCase().includes(s)) : items
    return list.filter((i) => i.active).slice(0, 40)
  }, [items, q])

  const qtyNum = type === 'adjustment' ? (counted === '' ? NaN : Number(counted) - (item?.currentStock ?? 0)) : Number(qty)
  const cost = Number(unitCost) || 0
  const total = type === 'purchase' ? Math.abs(qtyNum || 0) * cost : Math.abs(qtyNum || 0) * (item?.avgCost ?? 0)
  const gstAmt = type === 'purchase' ? (total * (Number(gst) || 0)) / 100 : 0
  const valid = !!item && Number.isFinite(qtyNum) && (type === 'adjustment' ? qtyNum !== 0 : qtyNum > 0) && (type !== 'issue' || !!dept)

  const save = async (again = false) => {
    if (!item || !valid) return
    setSaving(true)
    try {
      await recordTransaction({
        itemId: item.id, type, qty: round(qtyNum), date: fromInputDate(date),
        unitCost: type === 'purchase' ? cost : undefined, gstRate: type === 'purchase' ? Number(gst) || 0 : undefined,
        department: type === 'issue' ? dept : undefined,
        supplierId: type === 'purchase' || type === 'return' ? supplierId || null : undefined,
        invoiceNo: invoice || undefined, expiryDate: type === 'purchase' && expiry ? fromInputDate(expiry) : null,
        reason: reason || undefined, note: note || undefined,
      })
      toast(`${TX_META[type].short}: ${fmtNum(Math.abs(qtyNum))} ${item.unit} ${item.name}`)
      if (again) { setItemId(''); setQty(''); setCounted(''); setNote(''); setQ('') } else onClose()
    } catch (e) {
      toast((e as Error).message, 'err')
    } finally { setSaving(false) }
  }

  return (
    <Sheet open onClose={onClose} title="Stock entry"
      footer={item ? (
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" disabled={!valid || saving} onClick={() => save(true)}>Save & add more</Button>
          <Button className="flex-1" disabled={!valid || saving} onClick={() => save(false)}>Save</Button>
        </div>
      ) : undefined}>
      {/* type picker */}
      <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 scrollbar-none">
        {TYPES.map(({ t, icon }) => (
          <button key={t} onClick={() => setType(t)}
            style={type === t ? { background: TX_META[t].color, borderColor: TX_META[t].color } : undefined}
            className={cx('flex h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium',
              type === t ? 'text-white' : 'border-sand-200 bg-white')}>
            {icon}{TX_META[t].short === 'Adjusted' ? 'Stock count' : TX_META[t].short === 'Issued' ? 'Issue / Use' : TX_META[t].short}
          </button>
        ))}
      </div>

      {!item ? (
        <div>
          <div className="relative mb-3">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <Input autoFocus={canAutoFocus} placeholder="Search item to record…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-11" />
          </div>
          {items.length === 0 && <p className="py-8 text-center text-sm text-muted">No items yet. Add items first from the Items tab.</p>}
          <div className="divide-y divide-sand-200 rounded-2xl border border-sand-200 bg-white">
            {results.map((i) => {
              const c = catById.get(i.categoryId)
              return (
                <button key={i.id} onClick={() => setItemId(i.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-sand-50">
                  <Thumb image={i.image} icon={c?.icon} color={c?.color} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{i.name}</div>
                    <div className="text-xs text-muted">{c?.name}</div>
                  </div>
                  <div className="text-right text-sm tabular-nums">{fmtNum(i.currentStock)} <span className="text-muted">{i.unit}</span></div>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <button onClick={() => setItemId('')} className="flex w-full items-center gap-3 rounded-2xl border border-sand-200 bg-white p-3 text-left">
            <Thumb image={item.image} icon={catById.get(item.categoryId)?.icon} color={catById.get(item.categoryId)?.color} size={48} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{item.name}</div>
              <div className="text-sm text-muted">In stock: <b className="text-ink">{fmtNum(item.currentStock)} {item.unit}</b> · avg {fmtINR2(item.avgCost)}/{item.unit}</div>
            </div>
            <span className="text-xs font-medium text-forest-600">Change</span>
          </button>

          {type === 'adjustment' ? (
            <Field label={`Physical count (${item.unit})`} hint={Number.isFinite(qtyNum) ? `Difference: ${qtyNum > 0 ? '+' : ''}${fmtNum(qtyNum)} ${item.unit}` : 'Enter what you actually counted on the shelf'}>
              <Input type="number" inputMode="decimal" step="any" autoFocus value={counted} onChange={(e) => setCounted(e.target.value)} />
            </Field>
          ) : (
            <Field label={`Quantity (${item.unit})`}>
              <div className="flex gap-2">
                <Input type="number" inputMode="decimal" step="any" min="0" autoFocus value={qty} onChange={(e) => setQty(e.target.value)} className="flex-1 text-lg font-semibold" />
                {[1, 5, 10].map((n) => (
                  <button key={n} type="button" onClick={() => setQty(String((Number(qty) || 0) + n))} className="h-12 w-12 shrink-0 rounded-xl border border-sand-200 bg-white text-sm font-medium active:bg-sand-100">+{n}</button>
                ))}
              </div>
            </Field>
          )}

          {type === 'issue' && (
            <Field label="Issued to department">
              <div className="flex flex-wrap gap-2">
                {settings.departments.map((d) => (
                  <button key={d} type="button" onClick={() => setDept(d)} className={cx('h-10 rounded-xl border px-3 text-sm', dept === d ? 'border-forest-700 bg-forest-700 text-white' : 'border-sand-200 bg-white')}>{d}</button>
                ))}
              </div>
            </Field>
          )}

          {type === 'purchase' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label={`Rate ₹ / ${item.unit} (excl. GST)`}><Input type="number" inputMode="decimal" step="any" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} /></Field>
                <Field label="GST %">
                  <Select value={gst} onChange={(e) => setGst(Number(e.target.value))}>{GST_RATES.map((g) => <option key={g} value={g}>{g}%</option>)}</Select>
                </Field>
              </div>
              <Field label="Supplier">
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Invoice / Bill no."><Input value={invoice} onChange={(e) => setInvoice(e.target.value)} /></Field>
                <Field label="Expiry date"><Input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></Field>
              </div>
            </>
          )}

          {type === 'return' && (
            <Field label="Returned to supplier">
              <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
          )}

          {type === 'wastage' && (
            <Field label="Reason">
              <div className="flex flex-wrap gap-2">
                {WASTAGE_REASONS.map((r) => (
                  <button key={r} type="button" onClick={() => setReason(r)} className={cx('h-10 rounded-xl border px-3 text-sm', reason === r ? 'border-red-700 bg-red-700 text-white' : 'border-sand-200 bg-white')}>{r}</button>
                ))}
              </div>
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <div className="rounded-xl bg-sand-100 px-3.5 py-2">
              <div className="text-[13px] text-muted">Value</div>
              <div className="text-lg font-semibold tabular-nums">{fmtINR2(total + gstAmt)}</div>
              {gstAmt > 0 && <div className="text-[11px] text-muted">incl. GST {fmtINR2(gstAmt)}</div>}
            </div>
          </div>
          <Field label="Note (optional)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      )}
    </Sheet>
  )
}
