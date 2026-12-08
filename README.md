# Store Room · Resort Inventory Tracker

A mobile-first, installable (PWA) inventory and consumption tracker built for an Indian resort.
It covers groceries, F&B, bar, guest amenities, linen, housekeeping, engineering and more.

## Features

- **Dashboard & analytics**: stock value, purchases (with GST), consumption and wastage for 7 / 30 / 90 days or this month. Charts show purchases vs. consumption, consumption by department, spend by category, wastage by reason and top consumed items. It also lists items to reorder now and perishable batches expiring soon.
- **Stock entry in a few taps** (the orange + button):
  - Purchase / GRN: rate, GST slab, supplier, invoice no. and expiry
  - Issue to a department: Kitchen, Bar, Housekeeping, Rooms, Spa…
  - Wastage, with a reason
  - Return to supplier
  - Physical stock count, which records an adjustment
- **Items**: units (kg, L, pcs, dozen, crate, cylinder…), reorder and par levels, weighted-average cost, GST %, HSN, store location, preferred supplier, perishable shelf life and a photo from camera or gallery. Search, filters and CSV export.
- **Categories & labels**: 22 resort categories (with subcategories) and 10 labels (Veg, Non-Veg, Perishable, Imported, Hazardous…) come preloaded. Create or edit your own with an **uploaded image**, emoji icon and colour.
- **Suppliers**: GSTIN, one-tap call and WhatsApp, 90-day spend.
- **Stock log**: every movement grouped by day, filterable, deletable (stock is reversed), CSV export.
- **Settings**: departments, store locations, expiry alert window, JSON backup / restore, demo data, reset.
- **Install on phone**: Chrome → ⋮ → *Add to Home screen* (or *Install app*). The app opens full-screen and has a "Stock entry" home-screen shortcut.

## Architecture

| Layer | Choice |
|---|---|
| UI | React 19 + Vite + Tailwind v4, Recharts |
| Data | **Supabase Postgres**, the source of truth |
| Local cache | IndexedDB (Dexie): instant screens, readable offline |
| Auth | Supabase Auth with **one admin user**. Sign-ups are disabled. |
| Security | Row Level Security on every table: only the authenticated admin can read or write. The `anon` role has no table access. |
| Stock math | Postgres functions (`record_transaction`, `delete_transaction`) update stock and weighted-average cost atomically |
| Hosting | Vercel (static SPA + `vercel.json` rewrites), service worker for offline shell |

The schema lives in [`supabase/schema.sql`](supabase/schema.sql).

## Deploy on Vercel

1. Import `dhirajbit/inventory-tracker` in Vercel. The framework (Vite) is auto-detected.
2. Optional: set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The build falls back to the project's public URL and publishable key in `src/lib/supabase.ts`.
3. Deploy, open the URL on your phone in Chrome, sign in, and choose *Add to Home screen*.

## Admin login

There is a single admin account (username `admin`). The password is not stored in this repository.
To change it, use Supabase Dashboard → Authentication → Users → `admin@storeroom.app` → *Reset password*.

## Local development

```bash
npm install
npm run dev
```
