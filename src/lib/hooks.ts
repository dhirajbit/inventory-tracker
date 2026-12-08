import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, type Category, type Label, type Item, type Supplier, type Settings } from './db'
import { DEFAULT_DEPARTMENTS, DEFAULT_LOCATIONS } from './constants'

const EMPTY: never[] = []

export const useCategories = () => useLiveQuery(() => db.categories.orderBy('name').toArray(), []) ?? (EMPTY as Category[])
export const useLabels = () => useLiveQuery(() => db.labels.orderBy('name').toArray(), []) ?? (EMPTY as Label[])
export const useItems = () => useLiveQuery(() => db.items.orderBy('name').toArray(), []) ?? (EMPTY as Item[])
export const useSuppliers = () => useLiveQuery(() => db.suppliers.orderBy('name').toArray(), []) ?? (EMPTY as Supplier[])

const FALLBACK_SETTINGS: Settings = {
  id: 'app', resortName: 'Four Elements, Karjat', departments: DEFAULT_DEPARTMENTS, locations: DEFAULT_LOCATIONS, expiryAlertDays: 7, seeded: false,
}
export const useSettings = () => useLiveQuery(() => db.settings.get('app'), []) ?? FALLBACK_SETTINGS

export function useMap<T extends { id: string }>(list: T[]) {
  return useMemo(() => new Map(list.map((x) => [x.id, x])), [list])
}

/** Top-level categories with their children, plus a lookup for "root of" any category. */
export function useCategoryTree() {
  const cats = useCategories()
  return useMemo(() => {
    const byId = new Map(cats.map((c) => [c.id, c]))
    const roots = cats.filter((c) => !c.parentId)
    const children = new Map<string, Category[]>()
    for (const c of cats) if (c.parentId) children.set(c.parentId, [...(children.get(c.parentId) ?? []), c])
    const rootOf = (id: string) => {
      const c = byId.get(id)
      return c?.parentId ? byId.get(c.parentId) ?? c : c
    }
    /** all ids under (and including) a category */
    const descendants = (id: string) => [id, ...(children.get(id) ?? []).map((c) => c.id)]
    return { cats, byId, roots, children, rootOf, descendants }
  }, [cats])
}
