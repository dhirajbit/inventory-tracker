import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Pencil, ChevronRight, Tag, Shapes } from 'lucide-react'
import { uid, deleteCategory, deleteLabel, saveCategory, updateCategory, saveLabel, updateLabel, type Category, type Label } from '../lib/db'
import { useCategoryTree, useItems, useLabels } from '../lib/hooks'
import { Button, Card, Empty, Field, ImageUpload, Input, PageHeader, Select, Sheet, Textarea, Thumb, confirmAction, toast, canAutoFocus } from '../components/ui'
import { cx, fmtINRShort } from '../lib/utils'

const SWATCHES = ['#2f7d5b', '#16a085', '#3d7ea6', '#5b8fb9', '#6a4ce2', '#9b59b6', '#c39bd3', '#ee7fac', '#c0392b', '#a63d40', '#c2683a', '#e67e22', '#f39c12', '#c9a227', '#b5835a', '#6f4e37', '#7f8c8d', '#34495e']
const EMOJIS = ['📦', '🌾', '🌶️', '🫙', '🥬', '🍎', '🥛', '🍗', '🐟', '🍞', '🧂', '☕', '🍷', '🍺', '🧴', '🛏️', '🧹', '🍽️', '🔥', '🔧', '🏊', '💆', '🪔', '🖨️', '🩹', '🧺', '🧻', '🪣', '💡', '🌸', '🎉', '🚿']

export default function Categories() {
  const [tab, setTab] = useState<'cat' | 'label'>('cat')
  const [editCat, setEditCat] = useState<Partial<Category> | null>(null)
  const [editLabel, setEditLabel] = useState<Partial<Label> | null>(null)
  const { roots, children } = useCategoryTree()
  const labels = useLabels()
  const items = useItems()
  const nav = useNavigate()

  const stats = useMemo(() => {
    const m = new Map<string, { n: number; v: number }>()
    for (const i of items) {
      const v = Math.max(0, i.currentStock) * i.avgCost
      const s = m.get(i.categoryId) ?? { n: 0, v: 0 }
      m.set(i.categoryId, { n: s.n + 1, v: s.v + v })
    }
    return m
  }, [items])
  const catStat = (c: Category) => {
    const ids = [c.id, ...(children.get(c.id) ?? []).map((x) => x.id)]
    return ids.reduce((acc, id) => { const s = stats.get(id); return s ? { n: acc.n + s.n, v: acc.v + s.v } : acc }, { n: 0, v: 0 })
  }
  const labelCount = (id: string) => items.filter((i) => i.labelIds.includes(id)).length

  return (
    <div>
      <PageHeader title={tab === 'cat' ? 'Categories' : 'Labels'} subtitle={tab === 'cat' ? `${roots.length} categories` : `${labels.length} labels`}
        actions={<Button size="sm" onClick={() => (tab === 'cat' ? setEditCat({}) : setEditLabel({}))}><Plus size={18} />New</Button>} />
      <div className="px-4 md:px-8">
        <div className="mb-4 grid grid-cols-2 rounded-2xl bg-sand-100 p-1">
          {([['cat', 'Categories', Shapes], ['label', 'Labels', Tag]] as const).map(([k, l, Icon]) => (
            <button key={k} onClick={() => setTab(k)} className={cx('flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-medium', tab === k ? 'bg-white shadow-sm' : 'text-muted')}>
              <Icon size={16} />{l}
            </button>
          ))}
        </div>

        {tab === 'cat' ? (
          roots.length === 0 ? <Card><Empty icon={<Shapes />} title="No categories" action={<Button onClick={() => setEditCat({})}>Create category</Button>} /></Card> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {roots.map((c) => {
                const s = catStat(c)
                const subs = children.get(c.id) ?? []
                return (
                  <Card key={c.id} className="group relative overflow-hidden" onClick={() => nav(`/items?cat=${c.id}`)}>
                    <div className="relative h-24" style={{ background: c.image ? undefined : `linear-gradient(135deg, ${c.color}26, ${c.color}0d)` }}>
                      {c.image ? <img src={c.image} alt="" className="h-full w-full object-cover" /> : <span className="absolute inset-0 flex items-center justify-center text-5xl">{c.icon ?? '📦'}</span>}
                      <button onClick={(e) => { e.stopPropagation(); setEditCat(c) }} aria-label="Edit"
                        className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm"><Pencil size={15} /></button>
                    </div>
                    <div className="p-3">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                        <h3 className="line-clamp-2 text-[15px] leading-tight font-semibold">{c.name}</h3>
                      </div>
                      <p className="mt-1 text-xs text-muted">{s.n} items · {fmtINRShort(s.v)}</p>
                      {subs.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {subs.slice(0, 3).map((x) => (
                            <button key={x.id} onClick={(e) => { e.stopPropagation(); setEditCat(x) }} className="rounded-md bg-sand-100 px-1.5 py-0.5 text-[11px] text-muted">{x.name}</button>
                          ))}
                          {subs.length > 3 && <span className="px-1 text-[11px] text-muted">+{subs.length - 3}</span>}
                        </div>
                      )}
                    </div>
                  </Card>
                )
              })}
              <button onClick={() => setEditCat({})} className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sand-300 text-sm text-muted active:bg-sand-100">
                <Plus size={24} />New category
              </button>
            </div>
          )
        ) : (
          <Card className="divide-y divide-sand-100">
            {labels.length === 0 && <Empty icon={<Tag />} title="No labels" text="Labels like Veg, Perishable or Imported help you slice inventory across categories." />}
            {labels.map((l) => (
              <div key={l.id} className="flex items-center gap-3 px-3 py-2.5">
                <button onClick={() => nav(`/items?label=${l.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <Thumb image={l.image} icon={l.icon} color={l.color} size={44} rounded="rounded-full" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-medium"><span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />{l.name}</div>
                    <div className="text-xs text-muted">{labelCount(l.id)} items</div>
                  </div>
                  <ChevronRight size={18} className="text-muted" />
                </button>
                <button onClick={() => setEditLabel(l)} className="flex h-10 w-10 items-center justify-center rounded-full text-muted active:bg-sand-100" aria-label="Edit"><Pencil size={16} /></button>
              </div>
            ))}
          </Card>
        )}
      </div>

      {editCat && <CategoryForm value={editCat} roots={roots} hasKids={!!editCat.id && (children.get(editCat.id)?.length ?? 0) > 0} onClose={() => setEditCat(null)} />}
      {editLabel && <LabelForm value={editLabel} onClose={() => setEditLabel(null)} />}
    </div>
  )
}

function Appearance({ icon, color, image, onIcon, onColor, onImage, round }: {
  icon?: string; color: string; image?: string | null; onIcon: (v: string) => void; onColor: (v: string) => void; onImage: (v: string | null) => void; round?: boolean
}) {
  return (
    <>
      <Field label="Image (optional — photo of shelf, product or logo)">
        <ImageUpload value={image} onChange={onImage} fallback={<span className={round ? 'rounded-full' : ''}>{icon || '📦'}</span>} />
      </Field>
      <Field label="Icon">
        <div className="flex flex-wrap gap-1.5">
          {EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => onIcon(e)} className={cx('h-10 w-10 rounded-xl text-xl', icon === e ? 'bg-forest-100 ring-2 ring-forest-500' : 'bg-white border border-sand-200')}>{e}</button>
          ))}
          <Input value={icon ?? ''} onChange={(e) => onIcon(e.target.value)} placeholder="or type" className="h-10! w-24" maxLength={4} />
        </div>
      </Field>
      <Field label="Colour">
        <div className="flex flex-wrap gap-2">
          {SWATCHES.map((s) => (
            <button key={s} type="button" onClick={() => onColor(s)} style={{ background: s }} aria-label={s}
              className={cx('h-9 w-9 rounded-full', color === s && 'ring-2 ring-offset-2 ring-ink')} />
          ))}
          <input type="color" value={color} onChange={(e) => onColor(e.target.value)} className="h-9 w-9 cursor-pointer rounded-full border border-sand-200 bg-white" />
        </div>
      </Field>
    </>
  )
}

function CategoryForm({ value, roots, hasKids, onClose }: { value: Partial<Category>; roots: Category[]; hasKids: boolean; onClose: () => void }) {
  const [f, setF] = useState({
    name: value.name ?? '', parentId: value.parentId ?? '', icon: value.icon ?? '📦', color: value.color ?? SWATCHES[0],
    image: value.image ?? null, description: value.description ?? '',
  })
  const isEdit = !!value.id
  const save = async () => {
    if (!f.name.trim()) return
    const data = { name: f.name.trim(), parentId: f.parentId || null, icon: f.icon, color: f.color, image: f.image, description: f.description.trim() || undefined }
    if (isEdit) await updateCategory(value.id!, data)
    else await saveCategory({ id: uid(), ...data, createdAt: Date.now() })
    toast(isEdit ? 'Category updated' : 'Category created')
    onClose()
  }
  const remove = async () => {
    if (!confirmAction(`Delete category "${value.name}"${value.parentId ? '' : ' and its subcategories'}?`)) return
    try { await deleteCategory(value.id!); toast('Category deleted'); onClose() } catch (e) { toast((e as Error).message, 'err') }
  }
  return (
    <Sheet open onClose={onClose} title={isEdit ? 'Edit category' : 'New category'}
      footer={<div className="flex gap-2">{isEdit && <Button variant="danger" onClick={remove}>Delete</Button>}<Button className="flex-1" disabled={!f.name.trim()} onClick={save}>Save</Button></div>}>
      <div className="space-y-4">
        <Field label="Name *"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Bar & Liquor" autoFocus={!isEdit && canAutoFocus} /></Field>
        <Field label="Parent category" hint={hasKids ? 'Has subcategories, so it stays top-level' : 'Leave empty for a top-level category'}>
          <Select value={f.parentId} disabled={hasKids} onChange={(e) => setF({ ...f, parentId: e.target.value })}>
            <option value="">— Top level —</option>
            {roots.filter((r) => r.id !== value.id).map((r) => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}
          </Select>
        </Field>
        <Appearance icon={f.icon} color={f.color} image={f.image} onIcon={(icon) => setF({ ...f, icon })} onColor={(color) => setF({ ...f, color })} onImage={(image) => setF({ ...f, image })} />
        <Field label="Description"><Textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
    </Sheet>
  )
}

function LabelForm({ value, onClose }: { value: Partial<Label>; onClose: () => void }) {
  const [f, setF] = useState({ name: value.name ?? '', icon: value.icon ?? '🏷️', color: value.color ?? SWATCHES[0], image: value.image ?? null })
  const isEdit = !!value.id
  const save = async () => {
    if (!f.name.trim()) return
    const data = { name: f.name.trim(), icon: f.icon, color: f.color, image: f.image }
    if (isEdit) await updateLabel(value.id!, data)
    else await saveLabel({ id: uid(), ...data, createdAt: Date.now() })
    toast(isEdit ? 'Label updated' : 'Label created')
    onClose()
  }
  const remove = async () => {
    if (!confirmAction(`Delete label "${value.name}"? It will be removed from all items.`)) return
    await deleteLabel(value.id!); toast('Label deleted'); onClose()
  }
  return (
    <Sheet open onClose={onClose} title={isEdit ? 'Edit label' : 'New label'}
      footer={<div className="flex gap-2">{isEdit && <Button variant="danger" onClick={remove}>Delete</Button>}<Button className="flex-1" disabled={!f.name.trim()} onClick={save}>Save</Button></div>}>
      <div className="space-y-4">
        <Field label="Name *"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Jain-friendly" autoFocus={!isEdit && canAutoFocus} /></Field>
        <Appearance round icon={f.icon} color={f.color} image={f.image} onIcon={(icon) => setF({ ...f, icon })} onColor={(color) => setF({ ...f, color })} onImage={(image) => setF({ ...f, image })} />
      </div>
    </Sheet>
  )
}
