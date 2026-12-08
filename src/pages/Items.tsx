import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Package, Download, SlidersHorizontal } from 'lucide-react'
import { useCategoryTree, useItems, useLabels } from '../lib/hooks'
import { Button, Card, Chip, Empty, PageHeader, SearchBar, StatusBadge, Thumb } from '../components/ui'
import { ItemForm } from '../components/ItemForm'
import { useStockSheet } from '../components/StockSheet'
import { downloadFile, fmtINRShort, fmtNum, stockStatus, toCSV, cx } from '../lib/utils'

const STATUS = [
  { k: 'all', label: 'All' },
  { k: 'low', label: 'Low / Out' },
  { k: 'ok', label: 'In stock' },
  { k: 'perishable', label: 'Perishable' },
  { k: 'inactive', label: 'Inactive' },
]

export default function Items() {
  const items = useItems()
  const labels = useLabels()
  const { roots, byId, rootOf, descendants } = useCategoryTree()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const nav = useNavigate()
  const openStock = useStockSheet()
  const cat = sp.get('cat') ?? ''
  const status = sp.get('status') ?? 'all'
  const label = sp.get('label') ?? ''
  const creating = sp.get('new') === '1'

  const setParam = (k: string, v: string) => {
    const n = new URLSearchParams(sp)
    if (v && v !== 'all') n.set(k, v); else n.delete(k)
    setSp(n, { replace: true })
  }

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    const catIds = cat ? new Set(descendants(cat)) : null
    return items.filter((i) => {
      if (s && !(i.name.toLowerCase().includes(s) || i.sku?.toLowerCase().includes(s) || i.notes?.toLowerCase().includes(s))) return false
      if (catIds && !catIds.has(i.categoryId)) return false
      if (label && !i.labelIds.includes(label)) return false
      const st = stockStatus(i.currentStock, i.reorderLevel, i.parLevel)
      if (status === 'inactive') return !i.active
      if (!i.active) return false
      if (status === 'low') return st === 'low' || st === 'out'
      if (status === 'ok') return st === 'ok' || st === 'over'
      if (status === 'perishable') return i.perishable
      return true
    })
  }, [items, q, cat, label, status, descendants])

  const totalValue = filtered.reduce((s, i) => s + Math.max(0, i.currentStock) * i.avgCost, 0)
  const labelById = new Map(labels.map((l) => [l.id, l]))

  const exportCsv = () => {
    downloadFile(`stock-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(filtered.map((i) => ({
      Name: i.name, SKU: i.sku ?? '', Category: rootOf(i.categoryId)?.name ?? '', Subcategory: byId.get(i.categoryId)?.parentId ? byId.get(i.categoryId)?.name : '',
      Location: i.location, Stock: i.currentStock, Unit: i.unit, 'Reorder level': i.reorderLevel, 'Par level': i.parLevel,
      'Avg cost (₹)': i.avgCost.toFixed(2), 'Stock value (₹)': (Math.max(0, i.currentStock) * i.avgCost).toFixed(2), 'GST %': i.gstRate, HSN: i.hsn ?? '',
      Labels: i.labelIds.map((l) => labelById.get(l)?.name).filter(Boolean).join('; '),
    }))), 'text/csv')
  }

  return (
    <div>
      <PageHeader title="Items" subtitle={`${filtered.length} items · ${fmtINRShort(totalValue)} in stock`}
        actions={<>
          <Button variant="secondary" size="sm" onClick={exportCsv} className="hidden sm:inline-flex"><Download size={16} />CSV</Button>
          <Button size="sm" onClick={() => setParam('new', '1')}><Plus size={18} />Add</Button>
        </>} />

      <div className="top-safe sticky z-20 space-y-2 bg-sand-50/95 px-4 pb-2 pt-1 backdrop-blur md:px-8">
        <div className="flex gap-2">
          <div className="flex-1"><SearchBar value={q} onChange={setQ} placeholder="Search items, SKU…" /></div>
          <button onClick={() => setShowFilters((v) => !v)} aria-label="Filters"
            className={cx('flex h-12 w-12 items-center justify-center rounded-2xl border', showFilters || cat || label ? 'border-forest-700 bg-forest-700 text-white' : 'border-sand-200 bg-white')}>
            <SlidersHorizontal size={18} />
          </button>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none md:mx-0 md:px-0">
          {STATUS.map((s) => <Chip key={s.k} active={status === s.k} onClick={() => setParam('status', s.k)}>{s.label}</Chip>)}
        </div>
        {showFilters && (
          <div className="space-y-2 rounded-2xl border border-sand-200 bg-white p-3 animate-pop">
            <div className="text-xs font-medium text-muted">Category</div>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={!cat} onClick={() => setParam('cat', '')}>All</Chip>
              {roots.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setParam('cat', c.id)}>{c.icon} {c.name}</Chip>)}
            </div>
            <div className="pt-1 text-xs font-medium text-muted">Label</div>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={!label} onClick={() => setParam('label', '')}>All</Chip>
              {labels.map((l) => <Chip key={l.id} active={label === l.id} onClick={() => setParam('label', l.id)}>{l.icon} {l.name}</Chip>)}
            </div>
          </div>
        )}
        {!showFilters && (cat || label) && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            {cat && <Chip onClick={() => setParam('cat', '')} active>{byId.get(cat)?.icon} {byId.get(cat)?.name} ✕</Chip>}
            {label && <Chip onClick={() => setParam('label', '')} active>{labelById.get(label)?.name} ✕</Chip>}
          </div>
        )}
      </div>

      <div className="px-4 pt-2 md:px-8">
        {filtered.length === 0 ? (
          <Card><Empty icon={<Package />} title={items.length ? 'No matching items' : 'No items yet'} text={items.length ? 'Try a different search or filter.' : 'Add groceries, amenities, linen, liquor — anything you stock.'}
            action={<Button onClick={() => setParam('new', '1')}><Plus size={18} />Add item</Button>} /></Card>
        ) : (
          <Card className="divide-y divide-sand-100 overflow-hidden">
            {filtered.map((i) => {
              const c = byId.get(i.categoryId)
              const root = rootOf(i.categoryId)
              const st = stockStatus(i.currentStock, i.reorderLevel, i.parLevel)
              const pct = i.parLevel > 0 ? Math.min(100, (Math.max(0, i.currentStock) / i.parLevel) * 100) : 0
              return (
                <div key={i.id} className="flex items-center gap-3 px-3 py-3 md:px-4">
                  <Link to={`/items/${i.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <Thumb image={i.image ?? c?.image ?? root?.image} icon={c?.icon} color={c?.color} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{i.name}</div>
                      <div className="truncate text-xs text-muted">{c?.name}{i.location ? ` · ${i.location}` : ''}</div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 w-16 rounded-full bg-sand-100"><div className={cx('h-1.5 rounded-full', st === 'out' ? 'bg-red-500' : st === 'low' ? 'bg-amber-500' : 'bg-forest-500')} style={{ width: `${pct}%` }} /></div>
                        {(st === 'low' || st === 'out') && <StatusBadge status={st} />}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold tabular-nums">{fmtNum(i.currentStock)} <span className="text-xs font-normal text-muted">{i.unit}</span></div>
                      <div className="text-xs text-muted tabular-nums">{fmtINRShort(Math.max(0, i.currentStock) * i.avgCost)}</div>
                    </div>
                  </Link>
                  <button onClick={() => openStock({ type: 'issue', itemId: i.id })} aria-label="Record stock"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand-100 text-forest-700 active:bg-sand-200"><Plus size={18} /></button>
                </div>
              )
            })}
          </Card>
        )}
      </div>

      {creating && <ItemForm defaultCategoryId={cat || undefined} onClose={() => setParam('new', '')} onSaved={(id) => nav(`/items/${id}`)} />}
    </div>
  )
}
