import Dexie, { type EntityTable, type Table } from 'dexie'
import { supabase } from './supabase'
import { DEFAULT_DEPARTMENTS, DEFAULT_LOCATIONS, SEED_CATEGORIES, SEED_LABELS, type TxType } from './constants'

/*
 * Data architecture
 * - Supabase Postgres is the source of truth (RLS: only the logged-in admin).
 * - Dexie (IndexedDB) is a local read cache: the UI reads it via useLiveQuery, so screens
 *   are instant and still readable offline.
 * - Every write goes to Supabase first, then is mirrored into the cache. Stock movements
 *   run as Postgres functions so stock & average cost update atomically.
 */

export interface Category {
  id: string
  name: string
  parentId?: string | null
  icon?: string
  color: string
  image?: string | null // compressed data URL
  description?: string
  createdAt: number
}

export interface Label {
  id: string
  name: string
  color: string
  icon?: string
  image?: string | null
  createdAt: number
}

export interface Item {
  id: string
  name: string
  sku?: string
  categoryId: string
  labelIds: string[]
  unit: string
  location: string
  currentStock: number
  avgCost: number // weighted average cost per unit (₹, excl. GST)
  reorderLevel: number
  parLevel: number
  gstRate: number
  hsn?: string
  supplierId?: string | null
  perishable: boolean
  shelfLifeDays?: number | null
  image?: string | null
  notes?: string
  active: boolean
  createdAt: number
  updatedAt: number
}

export interface Supplier {
  id: string
  name: string
  contactPerson?: string
  phone?: string
  email?: string
  gstin?: string
  address?: string
  notes?: string
  createdAt: number
}

export interface Transaction {
  id: string
  itemId: string
  type: TxType
  qty: number // always positive except adjustment (signed delta)
  unitCost: number
  gstRate: number
  total: number // qty * unitCost (excl. GST)
  gstAmount: number
  date: number // epoch ms
  department?: string
  supplierId?: string | null
  invoiceNo?: string
  expiryDate?: number | null
  reason?: string
  note?: string
  createdAt: number
}

export interface Settings {
  id: 'app'
  resortName: string
  departments: string[]
  locations: string[]
  expiryAlertDays: number
  seeded: boolean
}

class InventoryDB extends Dexie {
  categories!: EntityTable<Category, 'id'>
  labels!: EntityTable<Label, 'id'>
  items!: EntityTable<Item, 'id'>
  suppliers!: EntityTable<Supplier, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor() {
    super('resort-inventory-cache')
    this.version(1).stores({
      categories: 'id, name, parentId',
      labels: 'id, name',
      items: 'id, name, categoryId, *labelIds, location, supplierId, active',
      suppliers: 'id, name',
      transactions: 'id, itemId, type, date, department, supplierId, [itemId+date]',
      settings: 'id',
    })
  }
}

export const db = new InventoryDB()

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`)

export function round(n: number, dp = 3) {
  const f = 10 ** dp
  return Math.round(n * f) / f
}

// ---------- camelCase <-> snake_case ----------
type Row = Record<string, unknown>
const toSnake = (k: string) => k.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase())
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
function snake(o: object): Row {
  const r: Row = {}
  for (const [k, v] of Object.entries(o)) if (v !== undefined) r[toSnake(k)] = v
  return r
}
function camel<T>(o: Row): T {
  const r: Row = {}
  for (const [k, v] of Object.entries(o)) if (v !== null || k.endsWith('_id') || k === 'image') r[toCamel(k)] = v
  return r as T
}

const TABLES = ['categories', 'labels', 'suppliers', 'items', 'transactions', 'settings'] as const
type TableName = (typeof TABLES)[number]
const local = (t: TableName) => db[t] as unknown as Table<Row, string>

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

// ---------- sync ----------
async function fetchAll(table: TableName): Promise<Row[]> {
  const PAGE = 1000
  const out: Row[] = []
  for (let from = 0; ; from += PAGE) {
    const data = check(await supabase.from(table).select('*').order('id').range(from, from + PAGE - 1)) as Row[]
    out.push(...data)
    if (data.length < PAGE) break
  }
  return out
}

let pulling: Promise<void> | null = null
/** Replace the local cache with the server's data. */
export function pullAll() {
  if (pulling) return pulling
  pulling = (async () => {
    const results = await Promise.all(TABLES.map((t) => fetchAll(t)))
    await db.transaction('rw', TABLES.map((t) => local(t)), async () => {
      for (let i = 0; i < TABLES.length; i++) {
        const t = local(TABLES[i])
        await t.clear()
        await t.bulkPut(results[i].map((r) => camel<Row>(r)))
      }
    })
  })().finally(() => { pulling = null })
  return pulling
}

export async function clearLocalCache() {
  await Promise.all(TABLES.map((t) => local(t).clear()))
}

// ---------- generic writes (remote first, then cache) ----------
async function upsertRemote<T extends { id: string }>(table: TableName, list: T[]) {
  for (let i = 0; i < list.length; i += 500) {
    check(await supabase.from(table).upsert(list.slice(i, i + 500).map(snake)))
  }
}

async function upsert<T extends { id: string }>(table: TableName, rows: T | T[]) {
  const list = Array.isArray(rows) ? rows : [rows]
  await upsertRemote(table, list)
  await local(table).bulkPut(list as unknown as Row[])
}

async function patch<T>(table: TableName, id: string, changes: Partial<T>) {
  const data = check(await supabase.from(table).update(snake(changes as object)).eq('id', id).select().single()) as Row
  await local(table).put(camel<Row>(data))
}

async function removeRows(table: TableName, ids: string[]) {
  if (!ids.length) return
  check(await supabase.from(table).delete().in('id', ids))
  await local(table).bulkDelete(ids)
}

// ---------- public API used by the UI ----------
export const saveCategory = (c: Category) => upsert('categories', c)
export const updateCategory = (id: string, c: Partial<Category>) => patch<Category>('categories', id, c)
export const saveLabel = (l: Label) => upsert('labels', l)
export const updateLabel = (id: string, l: Partial<Label>) => patch<Label>('labels', id, l)
export const saveSupplier = (s: Supplier) => upsert('suppliers', s)
export const updateSupplier = (id: string, s: Partial<Supplier>) => patch<Supplier>('suppliers', id, s)
export const updateItem = (id: string, i: Partial<Item>) => patch<Item>('items', id, { ...i, updatedAt: Date.now() })
export const updateSettings = (s: Partial<Settings>) => patch<Settings>('settings', 'app', s)

/** Create an item, optionally with an opening-stock entry. */
export async function createItem(item: Item, opening?: { qty: number; cost: number }) {
  await upsert('items', { ...item, currentStock: 0 })
  if (opening && opening.qty > 0) {
    await recordTransaction({ itemId: item.id, type: 'adjustment', qty: opening.qty, date: Date.now(), note: 'Opening stock' })
  }
}

export async function ensureSeeded() {
  const existing = check(await supabase.from('settings').select('id').eq('id', 'app').maybeSingle())
  if (existing) return
  const now = Date.now()
  const cats: Category[] = []
  for (const c of SEED_CATEGORIES) {
    const id = uid()
    cats.push({ id, name: c.name, icon: c.icon, color: c.color, description: c.description, parentId: null, createdAt: now })
    for (const child of c.children ?? []) cats.push({ id: uid(), name: child, icon: c.icon, color: c.color, parentId: id, createdAt: now })
  }
  await upsert('categories', cats.filter((c) => !c.parentId))
  await upsert('categories', cats.filter((c) => c.parentId))
  await upsert('labels', SEED_LABELS.map((l) => ({ id: uid(), ...l, createdAt: now })))
  await upsert('settings', {
    id: 'app', resortName: 'Four Elements, Karjat', departments: DEFAULT_DEPARTMENTS, locations: DEFAULT_LOCATIONS, expiryAlertDays: 7, seeded: true,
  } as Settings)
}

export type NewTx = Omit<Transaction, 'id' | 'createdAt' | 'total' | 'gstAmount' | 'unitCost' | 'gstRate'> & {
  unitCost?: number
  gstRate?: number
}

/** Records a movement; the server updates stock + weighted-average cost atomically. */
export async function recordTransaction(input: NewTx) {
  const res = check(await supabase.rpc('record_transaction', { p: snake({ ...input, id: uid() }) })) as { tx: Row; item: Row }
  const tx = camel<Transaction>(res.tx)
  await db.transaction('rw', db.items, db.transactions, async () => {
    await db.transactions.put(tx)
    await db.items.put(camel<Item>(res.item))
  })
  return tx
}

export async function deleteTransaction(id: string) {
  const item = check(await supabase.rpc('delete_transaction', { p_id: id })) as Row | null
  await db.transaction('rw', db.items, db.transactions, async () => {
    await db.transactions.delete(id)
    if (item) await db.items.put(camel<Item>(item))
  })
}

export async function deleteItem(id: string) {
  check(await supabase.from('items').delete().eq('id', id)) // transactions cascade
  await db.transaction('rw', db.items, db.transactions, async () => {
    await db.transactions.where('itemId').equals(id).delete()
    await db.items.delete(id)
  })
}

export async function deleteCategory(id: string) {
  const children = await db.categories.where('parentId').equals(id).toArray()
  const ids = [id, ...children.map((c) => c.id)]
  const used = await db.items.where('categoryId').anyOf(ids).count()
  if (used > 0) throw new Error(`${used} item(s) use this category. Move them first.`)
  await removeRows('categories', [...children.map((c) => c.id), id])
}

export async function deleteLabel(id: string) {
  check(await supabase.rpc('delete_label', { p_id: id }))
  await db.transaction('rw', db.items, db.labels, async () => {
    const items = await db.items.where('labelIds').equals(id).toArray()
    for (const it of items) await db.items.update(it.id, { labelIds: it.labelIds.filter((l) => l !== id) })
    await db.labels.delete(id)
  })
}

export async function deleteSupplier(id: string) {
  await removeRows('suppliers', [id]) // FK sets items/transactions supplier_id to null
  await db.items.where('supplierId').equals(id).modify({ supplierId: null })
  await db.transactions.where('supplierId').equals(id).modify({ supplierId: null })
}

/** Bulk insert used by demo data / restore. */
export async function bulkInsert(data: { suppliers?: Supplier[]; items?: Item[]; transactions?: Transaction[] }) {
  // Upload everything first, then update the cache in one go so the UI never shows half-loaded data.
  const suppliers = data.suppliers ?? [], items = data.items ?? [], transactions = data.transactions ?? []
  await upsertRemote('suppliers', suppliers)
  await upsertRemote('items', items)
  await upsertRemote('transactions', transactions)
  await db.transaction('rw', db.suppliers, db.items, db.transactions, async () => {
    await db.suppliers.bulkPut(suppliers)
    await db.items.bulkPut(items)
    await db.transactions.bulkPut(transactions)
  })
}

/** keepTaxonomy=true wipes items, suppliers & history; false wipes everything. */
export async function resetData(keepTaxonomy: boolean) {
  check(await supabase.rpc('reset_data', { keep_taxonomy: keepTaxonomy }))
  if (!keepTaxonomy) await ensureSeeded()
  await pullAll()
}

// ---------- Backup ----------
export async function exportBackup() {
  await pullAll()
  const [categories, labels, items, suppliers, transactions, settings] = await Promise.all([
    db.categories.toArray(), db.labels.toArray(), db.items.toArray(),
    db.suppliers.toArray(), db.transactions.toArray(), db.settings.toArray(),
  ])
  return { app: 'resort-inventory', version: 1, exportedAt: new Date().toISOString(), categories, labels, items, suppliers, transactions, settings }
}

export async function importBackup(data: Awaited<ReturnType<typeof exportBackup>>) {
  if (data?.app !== 'resort-inventory') throw new Error('Not a valid backup file')
  check(await supabase.rpc('reset_data', { keep_taxonomy: false }))
  await upsert('settings', data.settings)
  await upsert('categories', data.categories.filter((c) => !c.parentId))
  await upsert('categories', data.categories.filter((c) => c.parentId))
  await upsert('labels', data.labels)
  await bulkInsert({ suppliers: data.suppliers, items: data.items, transactions: data.transactions })
  await pullAll()
}
