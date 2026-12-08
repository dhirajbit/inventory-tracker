// Domain defaults for an Indian resort store / F&B + housekeeping operation.

export const UNITS = [
  'kg', 'g', 'L', 'ml', 'pcs', 'dozen', 'packet', 'box', 'bottle', 'can',
  'crate', 'bag', 'sack', 'roll', 'pair', 'set', 'cylinder', 'tray', 'bundle', 'tin', 'jar', 'pouch',
] as const

// GST slabs. Since 22 Sep 2025 (GST 2.0) most goods are 5% / 18%, with 40% for
// luxury & sin goods. 12% / 28% kept for older invoices.
export const GST_RATES = [0, 5, 12, 18, 28, 40] as const

export const DEFAULT_DEPARTMENTS = [
  'Kitchen', 'Restaurant', 'Bar', 'Housekeeping', 'Rooms', 'Front Office', 'Spa',
  'Maintenance', 'Garden & Pool', 'Banquet & Events', 'Staff Cafeteria', 'Laundry',
]

export const DEFAULT_LOCATIONS = [
  'Main Store', 'Kitchen Store', 'Cold Room', 'Bar Store', 'Housekeeping Store', 'Maintenance Store',
]

export const WASTAGE_REASONS = [
  'Expired', 'Spoiled', 'Damaged / Breakage', 'Pest damage', 'Over-production', 'Theft / Missing', 'Other',
]

export type TxType = 'purchase' | 'issue' | 'wastage' | 'adjustment' | 'return'

export const TX_META: Record<TxType, { label: string; short: string; sign: 1 | -1 | 0; color: string }> = {
  purchase: { label: 'Purchase (Stock In)', short: 'Purchase', sign: 1, color: '#2f7d5b' },
  issue: { label: 'Issue / Consumption', short: 'Issued', sign: -1, color: '#c2683a' },
  wastage: { label: 'Wastage', short: 'Wastage', sign: -1, color: '#b23a3a' },
  return: { label: 'Return to Supplier', short: 'Returned', sign: -1, color: '#7a5aa6' },
  adjustment: { label: 'Stock Count Adjustment', short: 'Adjusted', sign: 0, color: '#4a6a85' },
}

export interface SeedCategory {
  name: string
  icon: string
  color: string
  description: string
  children?: string[]
}

// Researched from typical resort purchase registers (F&B, HK, engineering, guest amenities).
export const SEED_CATEGORIES: SeedCategory[] = [
  { name: 'Grains, Flours & Pulses', icon: '🌾', color: '#c9a227', description: 'Rice, atta, maida, besan, sooji, dal and pulses', children: ['Rice', 'Atta & Flours', 'Dals & Pulses'] },
  { name: 'Spices & Masalas', icon: '🌶️', color: '#c0392b', description: 'Whole & ground spices, masala blends, dry fruits', children: ['Whole Spices', 'Ground Masalas', 'Dry Fruits & Nuts'] },
  { name: 'Edible Oils & Ghee', icon: '🫙', color: '#d4a017', description: 'Refined oil, mustard oil, groundnut oil, desi ghee, vanaspati' },
  { name: 'Fresh Vegetables & Fruits', icon: '🥬', color: '#2e8b57', description: 'Daily sabzi, herbs, seasonal fruits', children: ['Vegetables', 'Fruits', 'Herbs & Greens'] },
  { name: 'Dairy & Eggs', icon: '🥛', color: '#5b8fb9', description: 'Milk, curd, paneer, butter, cream, cheese, eggs' },
  { name: 'Meat, Poultry & Seafood', icon: '🍗', color: '#a63d40', description: 'Chicken, mutton, fish, prawns' },
  { name: 'Bakery & Breakfast', icon: '🍞', color: '#b5835a', description: 'Bread, pav, cereals, jams, honey, spreads' },
  { name: 'Sugar, Salt & Condiments', icon: '🧂', color: '#8d99ae', description: 'Sugar, jaggery, salt, sauces, pickles, vinegar' },
  { name: 'Tea, Coffee & Beverages', icon: '☕', color: '#6f4e37', description: 'Tea, coffee, juices, soft drinks, mineral water' },
  { name: 'Bar & Liquor', icon: '🍷', color: '#7b2d43', description: 'Beer, spirits, wine, mixers (excise-tracked)', children: ['Beer', 'Spirits', 'Wine', 'Mixers'] },
  { name: 'Guest Room Amenities', icon: '🧴', color: '#9b59b6', description: 'Soap, shampoo, dental & shaving kits, slippers, in-room tea/coffee' },
  { name: 'Linen & Laundry', icon: '🛏️', color: '#3d7ea6', description: 'Bedsheets, towels, pillow covers, bathrobes, laundry chemicals' },
  { name: 'Housekeeping & Cleaning', icon: '🧹', color: '#16a085', description: 'Floor cleaner, phenyl, detergents, garbage bags, mops' },
  { name: 'Crockery, Cutlery & Utensils', icon: '🍽️', color: '#7f8c8d', description: 'Plates, glasses, cutlery, kitchen utensils' },
  { name: 'Packaging & Disposables', icon: '📦', color: '#a0785a', description: 'Foil, cling film, takeaway boxes, tissues, napkins' },
  { name: 'Fuel & Utilities', icon: '🔥', color: '#e67e22', description: 'LPG cylinders, diesel for DG set, charcoal, firewood' },
  { name: 'Maintenance & Engineering', icon: '🔧', color: '#34495e', description: 'Bulbs, electrical, plumbing, paint, tools, AC spares' },
  { name: 'Garden & Pool', icon: '🏊', color: '#1abc9c', description: 'Chlorine, pool chemicals, fertiliser, pesticides, seeds' },
  { name: 'Spa & Wellness', icon: '💆', color: '#c39bd3', description: 'Massage oils, ubtan, spa towels, aroma candles' },
  { name: 'Pooja & Décor', icon: '🪔', color: '#f39c12', description: 'Flowers, diyas, agarbatti, rangoli, festive décor' },
  { name: 'Stationery & Printing', icon: '🖨️', color: '#5d6d7e', description: 'KOT rolls, bill books, printer paper, registers' },
  { name: 'First Aid & Safety', icon: '🩹', color: '#e74c3c', description: 'First-aid kits, medicines, fire-safety refills, PPE' },
]

export const SEED_LABELS: { name: string; color: string; icon: string }[] = [
  { name: 'Perishable', color: '#c0392b', icon: '⏳' },
  { name: 'Veg', color: '#2e8b57', icon: '🟢' },
  { name: 'Non-Veg', color: '#a63d40', icon: '🔴' },
  { name: 'Fast-moving', color: '#e67e22', icon: '⚡' },
  { name: 'Local vendor', color: '#16a085', icon: '🏪' },
  { name: 'Imported', color: '#2c3e50', icon: '✈️' },
  { name: 'Organic', color: '#27ae60', icon: '🌱' },
  { name: 'Fragile', color: '#8e44ad', icon: '🥂' },
  { name: 'Hazardous', color: '#d35400', icon: '⚠️' },
  { name: 'Seasonal', color: '#f1c40f', icon: '🍂' },
]
