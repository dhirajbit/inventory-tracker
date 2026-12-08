import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Mail, Phone, Plus, Truck, Pencil } from 'lucide-react'
import { db, uid, saveSupplier, updateSupplier, deleteSupplier, type Supplier } from '../lib/db'
import { useItems, useSuppliers } from '../lib/hooks'
import { Button, Card, Empty, Field, Input, PageHeader, SearchBar, Sheet, Textarea, confirmAction, toast, canAutoFocus } from '../components/ui'
import { DAY, fmtINRShort } from '../lib/utils'

const NONE: never[] = []

export default function Suppliers() {
  const suppliers = useSuppliers()
  const items = useItems()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Partial<Supplier> | null>(null)
  const since = Date.now() - 90 * DAY
  const purchases = useLiveQuery(() => db.transactions.where('type').equals('purchase').filter((t) => t.date >= since).toArray(), []) ?? NONE
  const spend = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of purchases) if (t.supplierId) m.set(t.supplierId, (m.get(t.supplierId) ?? 0) + t.total + t.gstAmount)
    return m
  }, [purchases])
  const list = suppliers.filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase()) || s.contactPerson?.toLowerCase().includes(q.toLowerCase()))

  return (
    <div>
      <PageHeader title="Suppliers" subtitle={`${suppliers.length} vendors`} actions={<Button size="sm" onClick={() => setEdit({})}><Plus size={18} />Add</Button>} />
      <div className="space-y-3 px-4 md:px-8">
        <SearchBar value={q} onChange={setQ} placeholder="Search suppliers" />
        {list.length === 0 ? <Card><Empty icon={<Truck />} title="No suppliers" text="Add your vendors: mandi, dairy, wholesaler, liquor shop, amenities supplier…" action={<Button onClick={() => setEdit({})}>Add supplier</Button>} /></Card> : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((s) => (
              <Card key={s.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{s.name}</h3>
                    <p className="text-sm text-muted">{s.contactPerson || '—'}</p>
                  </div>
                  <button onClick={() => setEdit(s)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted active:bg-sand-100" aria-label="Edit"><Pencil size={16} /></button>
                </div>
                <div className="mt-3 flex gap-4 text-sm">
                  <div><div className="text-xs text-muted">90-day spend</div><div className="font-semibold">{fmtINRShort(spend.get(s.id) ?? 0)}</div></div>
                  <div><div className="text-xs text-muted">Items</div><div className="font-semibold">{items.filter((i) => i.supplierId === s.id).length}</div></div>
                  {s.gstin && <div className="min-w-0"><div className="text-xs text-muted">GSTIN</div><div className="truncate font-mono text-xs leading-5">{s.gstin}</div></div>}
                </div>
                <div className="mt-3 flex gap-2">
                  {s.phone && <a href={`tel:${s.phone.replace(/\s/g, '')}`} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-forest-50 text-sm font-medium text-forest-700"><Phone size={16} />Call</a>}
                  {s.phone && <a href={`https://wa.me/${s.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#25d366]/10 text-sm font-medium text-[#128c4a]">WhatsApp</a>}
                  {s.email && <a href={`mailto:${s.email}`} className="flex h-10 w-12 items-center justify-center rounded-xl bg-sand-100 text-muted" aria-label="Email"><Mail size={16} /></a>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
      {edit && <SupplierForm value={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

function SupplierForm({ value, onClose }: { value: Partial<Supplier>; onClose: () => void }) {
  const [f, setF] = useState({
    name: value.name ?? '', contactPerson: value.contactPerson ?? '', phone: value.phone ?? '', email: value.email ?? '',
    gstin: value.gstin ?? '', address: value.address ?? '', notes: value.notes ?? '',
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const save = async () => {
    if (!f.name.trim()) return
    const data = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || undefined])) as Omit<Supplier, 'id' | 'createdAt'>
    if (value.id) await updateSupplier(value.id, data)
    else await saveSupplier({ ...data, id: uid(), createdAt: Date.now() })
    toast('Supplier saved'); onClose()
  }
  const remove = async () => {
    if (!confirmAction(`Delete supplier "${value.name}"? Past purchases are kept.`)) return
    await deleteSupplier(value.id!)
    toast('Supplier deleted'); onClose()
  }
  return (
    <Sheet open onClose={onClose} title={value.id ? 'Edit supplier' : 'New supplier'}
      footer={<div className="flex gap-2">{value.id && <Button variant="danger" onClick={remove}>Delete</Button>}<Button className="flex-1" disabled={!f.name.trim()} onClick={save}>Save</Button></div>}>
      <div className="space-y-4">
        <Field label="Business name *"><Input value={f.name} onChange={set('name')} autoFocus={!value.id && canAutoFocus} /></Field>
        <Field label="Contact person"><Input value={f.contactPerson} onChange={set('contactPerson')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone / WhatsApp"><Input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="+91" /></Field>
          <Field label="Email"><Input type="email" inputMode="email" value={f.email} onChange={set('email')} /></Field>
        </div>
        <Field label="GSTIN" hint="15-character GST number for input tax credit"><Input value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} maxLength={15} className="font-mono" /></Field>
        <Field label="Address"><Textarea rows={2} value={f.address} onChange={set('address')} /></Field>
        <Field label="Notes"><Textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="Payment terms, delivery days…" /></Field>
      </div>
    </Sheet>
  )
}
