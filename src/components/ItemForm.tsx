import { useState } from 'react'
import { Sheet, Button, Field, Input, Select, Textarea, Toggle, ImageUpload, toast } from './ui'
import { createItem, updateItem, uid, type Item } from '../lib/db'
import { useCategoryTree, useLabels, useSettings, useSuppliers } from '../lib/hooks'
import { UNITS, GST_RATES } from '../lib/constants'
import { cx } from '../lib/utils'

export function ItemForm({ item, defaultCategoryId, onClose, onSaved }: { item?: Item; defaultCategoryId?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const { roots, children, byId } = useCategoryTree()
  const labels = useLabels()
  const suppliers = useSuppliers()
  const settings = useSettings()
  const [f, setF] = useState(() => ({
    name: item?.name ?? '',
    sku: item?.sku ?? '',
    categoryId: item?.categoryId ?? defaultCategoryId ?? '',
    labelIds: item?.labelIds ?? [],
    unit: item?.unit ?? 'kg',
    location: item?.location ?? settings.locations[0] ?? 'Main Store',
    reorderLevel: item?.reorderLevel?.toString() ?? '',
    parLevel: item?.parLevel?.toString() ?? '',
    avgCost: item?.avgCost ? String(Math.round(item.avgCost * 100) / 100) : '',
    openingStock: '',
    gstRate: item?.gstRate ?? 5,
    hsn: item?.hsn ?? '',
    supplierId: item?.supplierId ?? '',
    perishable: item?.perishable ?? false,
    shelfLifeDays: item?.shelfLifeDays?.toString() ?? '',
    image: item?.image ?? null,
    notes: item?.notes ?? '',
    active: item?.active ?? true,
  }))
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }))
  const cat = byId.get(f.categoryId)
  const valid = f.name.trim() && f.categoryId && f.unit

  const save = async () => {
    if (!valid) return
    const now = Date.now()
    const base = {
      name: f.name.trim(), sku: f.sku.trim() || undefined, categoryId: f.categoryId, labelIds: f.labelIds, unit: f.unit,
      location: f.location, reorderLevel: Number(f.reorderLevel) || 0, parLevel: Number(f.parLevel) || 0,
      gstRate: Number(f.gstRate), hsn: f.hsn.trim() || undefined, supplierId: f.supplierId || null,
      perishable: f.perishable, shelfLifeDays: f.perishable ? Number(f.shelfLifeDays) || null : null,
      image: f.image, notes: f.notes.trim() || undefined, active: f.active, updatedAt: now,
    }
    if (item) {
      await updateItem(item.id, { ...base, avgCost: Number(f.avgCost) || item.avgCost })
      toast('Item updated')
      onClose()
      onSaved?.(item.id)
      return
    } else {
      const id = uid()
      const opening = Number(f.openingStock) || 0
      const cost = Number(f.avgCost) || 0
      await createItem({ id, ...base, currentStock: 0, avgCost: cost, createdAt: now }, { qty: opening, cost })
      toast('Item added')
      onClose()
      onSaved?.(id)
    }
  }

  return (
    <Sheet open onClose={onClose} title={item ? 'Edit item' : 'New item'}
      footer={<Button className="w-full" disabled={!valid} onClick={save}>{item ? 'Save changes' : 'Add item'}</Button>}>
      <div className="space-y-4">
        <ImageUpload value={f.image} onChange={(v) => set('image', v)} fallback={<span>{cat?.icon ?? '📦'}</span>} />
        <Field label="Item name *"><Input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Basmati Rice" /></Field>
        <Field label="Category *">
          <Select value={f.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">Select category</option>
            {roots.map((r) => (
              <optgroup key={r.id} label={`${r.icon ?? ''} ${r.name}`}>
                <option value={r.id}>{r.name}</option>
                {(children.get(r.id) ?? []).map((c) => <option key={c.id} value={c.id}>&nbsp;&nbsp;↳ {c.name}</option>)}
              </optgroup>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Unit *"><Select value={f.unit} onChange={(e) => set('unit', e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</Select></Field>
          <Field label="Store location">
            <Select value={f.location} onChange={(e) => set('location', e.target.value)}>{settings.locations.map((l) => <option key={l}>{l}</option>)}</Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Reorder level" hint="Alert when stock falls to this"><Input type="number" inputMode="decimal" step="any" value={f.reorderLevel} onChange={(e) => set('reorderLevel', e.target.value)} /></Field>
          <Field label="Par level" hint="Ideal stock to hold"><Input type="number" inputMode="decimal" step="any" value={f.parLevel} onChange={(e) => set('parLevel', e.target.value)} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Cost ₹ / ${f.unit}`} hint={item ? 'Weighted average' : 'Excl. GST'}><Input type="number" inputMode="decimal" step="any" value={f.avgCost} onChange={(e) => set('avgCost', e.target.value)} /></Field>
          {!item ? (
            <Field label="Opening stock"><Input type="number" inputMode="decimal" step="any" value={f.openingStock} onChange={(e) => set('openingStock', e.target.value)} /></Field>
          ) : (
            <Field label="GST %"><Select value={f.gstRate} onChange={(e) => set('gstRate', Number(e.target.value))}>{GST_RATES.map((g) => <option key={g} value={g}>{g}%</option>)}</Select></Field>
          )}
        </div>
        {!item && (
          <Field label="GST %"><Select value={f.gstRate} onChange={(e) => set('gstRate', Number(e.target.value))}>{GST_RATES.map((g) => <option key={g} value={g}>{g}%</option>)}</Select></Field>
        )}
        <Field label="Labels">
          <div className="flex flex-wrap gap-2">
            {labels.map((l) => {
              const on = f.labelIds.includes(l.id)
              return (
                <button key={l.id} type="button" onClick={() => set('labelIds', on ? f.labelIds.filter((x) => x !== l.id) : [...f.labelIds, l.id])}
                  style={on ? { background: l.color, borderColor: l.color } : undefined}
                  className={cx('flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px]', on ? 'text-white' : 'border-sand-200 bg-white')}>
                  {l.image ? <img src={l.image} className="h-5 w-5 rounded-full object-cover" alt="" /> : <span>{l.icon}</span>}{l.name}
                </button>
              )
            })}
          </div>
        </Field>
        <Toggle label="Perishable (track expiry)" checked={f.perishable} onChange={(v) => set('perishable', v)} />
        {f.perishable && <Field label="Shelf life (days)" hint="Used to pre-fill expiry date on purchase"><Input type="number" inputMode="numeric" value={f.shelfLifeDays} onChange={(e) => set('shelfLifeDays', e.target.value)} /></Field>}
        <Field label="Preferred supplier">
          <Select value={f.supplierId} onChange={(e) => set('supplierId', e.target.value)}>
            <option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="SKU / Code"><Input value={f.sku} onChange={(e) => set('sku', e.target.value)} /></Field>
          <Field label="HSN code"><Input value={f.hsn} onChange={(e) => set('hsn', e.target.value)} inputMode="numeric" /></Field>
        </div>
        <Field label="Notes"><Textarea rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Brand, pack size, storage instructions…" /></Field>
        {item && <Toggle label="Active item" checked={f.active} onChange={(v) => set('active', v)} />}
      </div>
    </Sheet>
  )
}
