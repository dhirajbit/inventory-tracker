import { db, uid, round, bulkInsert, type Item, type Transaction, type Supplier } from './db'
import { DAY, startOfDay } from './utils'

// [name, category (sub or top), unit, ₹ price/unit, GST%, reorder, par, dailyUse, dept, labels, perishable, supplierIdx]
type Row = [string, string, string, number, number, number, number, number, string, string[], boolean, number]

const ROWS: Row[] = [
  ['Basmati Rice', 'Rice', 'kg', 95, 5, 25, 100, 6, 'Kitchen', ['Veg', 'Fast-moving'], false, 0],
  ['Sona Masoori Rice', 'Rice', 'kg', 58, 5, 20, 80, 4, 'Staff Cafeteria', ['Veg'], false, 0],
  ['Whole Wheat Atta', 'Atta & Flours', 'kg', 42, 5, 25, 100, 7, 'Kitchen', ['Veg', 'Fast-moving'], false, 0],
  ['Maida', 'Atta & Flours', 'kg', 38, 5, 10, 40, 2, 'Kitchen', ['Veg'], false, 0],
  ['Toor Dal', 'Dals & Pulses', 'kg', 145, 5, 10, 40, 2.5, 'Kitchen', ['Veg'], false, 0],
  ['Moong Dal', 'Dals & Pulses', 'kg', 125, 5, 8, 30, 1.5, 'Kitchen', ['Veg'], false, 0],
  ['Rajma', 'Dals & Pulses', 'kg', 160, 5, 5, 20, 0.8, 'Kitchen', ['Veg'], false, 0],
  ['Refined Sunflower Oil', 'Edible Oils & Ghee', 'L', 135, 5, 15, 60, 4, 'Kitchen', ['Veg', 'Fast-moving'], false, 0],
  ['Desi Ghee', 'Edible Oils & Ghee', 'kg', 620, 5, 3, 12, 0.6, 'Kitchen', ['Veg'], false, 0],
  ['Turmeric Powder', 'Ground Masalas', 'kg', 240, 5, 1, 5, 0.15, 'Kitchen', ['Veg'], false, 0],
  ['Red Chilli Powder', 'Ground Masalas', 'kg', 320, 5, 1, 5, 0.2, 'Kitchen', ['Veg'], false, 0],
  ['Garam Masala', 'Ground Masalas', 'kg', 680, 5, 0.5, 3, 0.08, 'Kitchen', ['Veg'], false, 0],
  ['Cashew Nuts', 'Dry Fruits & Nuts', 'kg', 900, 5, 1, 5, 0.2, 'Kitchen', ['Veg'], false, 0],
  ['Sugar', 'Sugar, Salt & Condiments', 'kg', 44, 5, 15, 60, 3, 'Restaurant', ['Veg'], false, 0],
  ['Onion', 'Vegetables', 'kg', 35, 0, 20, 60, 12, 'Kitchen', ['Veg', 'Perishable', 'Local vendor'], true, 1],
  ['Tomato', 'Vegetables', 'kg', 40, 0, 15, 40, 9, 'Kitchen', ['Veg', 'Perishable', 'Local vendor'], true, 1],
  ['Potato', 'Vegetables', 'kg', 28, 0, 20, 60, 8, 'Kitchen', ['Veg', 'Perishable', 'Local vendor'], true, 1],
  ['Coriander Leaves', 'Herbs & Greens', 'bundle', 15, 0, 10, 30, 8, 'Kitchen', ['Veg', 'Perishable'], true, 1],
  ['Banana', 'Fruits', 'dozen', 60, 0, 5, 20, 4, 'Restaurant', ['Veg', 'Perishable'], true, 1],
  ['Papaya', 'Fruits', 'kg', 45, 0, 5, 20, 4, 'Restaurant', ['Veg', 'Perishable'], true, 1],
  ['Full Cream Milk', 'Dairy & Eggs', 'L', 68, 0, 20, 60, 18, 'Kitchen', ['Veg', 'Perishable', 'Fast-moving'], true, 2],
  ['Paneer', 'Dairy & Eggs', 'kg', 420, 5, 3, 12, 2, 'Kitchen', ['Veg', 'Perishable'], true, 2],
  ['Curd', 'Dairy & Eggs', 'kg', 80, 0, 5, 20, 4, 'Kitchen', ['Veg', 'Perishable'], true, 2],
  ['Butter (Amul)', 'Dairy & Eggs', 'kg', 540, 5, 2, 10, 0.8, 'Restaurant', ['Veg', 'Perishable'], true, 2],
  ['Eggs', 'Dairy & Eggs', 'tray', 210, 0, 5, 20, 3, 'Restaurant', ['Non-Veg', 'Perishable'], true, 2],
  ['Chicken (Curry Cut)', 'Meat, Poultry & Seafood', 'kg', 260, 0, 5, 25, 5, 'Kitchen', ['Non-Veg', 'Perishable'], true, 3],
  ['Mutton', 'Meat, Poultry & Seafood', 'kg', 780, 0, 3, 10, 1.5, 'Kitchen', ['Non-Veg', 'Perishable'], true, 3],
  ['Fish (Surmai)', 'Meat, Poultry & Seafood', 'kg', 650, 0, 2, 8, 1, 'Kitchen', ['Non-Veg', 'Perishable'], true, 3],
  ['Bread Loaf', 'Bakery & Breakfast', 'pcs', 45, 0, 10, 30, 8, 'Restaurant', ['Veg', 'Perishable'], true, 1],
  ['Cornflakes', 'Bakery & Breakfast', 'box', 220, 18, 4, 15, 1, 'Restaurant', ['Veg'], false, 0],
  ['Tea Leaves (Assam CTC)', 'Tea, Coffee & Beverages', 'kg', 480, 5, 2, 8, 0.4, 'Restaurant', ['Veg'], false, 0],
  ['Filter Coffee Powder', 'Tea, Coffee & Beverages', 'kg', 720, 5, 2, 6, 0.3, 'Restaurant', ['Veg'], false, 0],
  ['Mineral Water 1L', 'Tea, Coffee & Beverages', 'crate', 240, 18, 10, 40, 4, 'Rooms', ['Fast-moving'], false, 4],
  ['Soft Drinks 300ml', 'Tea, Coffee & Beverages', 'crate', 480, 40, 4, 15, 1, 'Restaurant', [], false, 4],
  ['Kingfisher Premium 650ml', 'Beer', 'bottle', 165, 0, 48, 200, 18, 'Bar', ['Fragile'], false, 5],
  ['Old Monk Rum 750ml', 'Spirits', 'bottle', 540, 0, 6, 24, 1.2, 'Bar', ['Fragile'], false, 5],
  ['Sula Shiraz 750ml', 'Wine', 'bottle', 850, 0, 6, 24, 0.8, 'Bar', ['Fragile'], false, 5],
  ['Tonic Water', 'Mixers', 'can', 60, 40, 12, 48, 3, 'Bar', [], false, 4],
  ['Toiletry Kit (Soap+Shampoo)', 'Guest Room Amenities', 'set', 38, 18, 100, 400, 30, 'Rooms', ['Fast-moving'], false, 6],
  ['Dental Kit', 'Guest Room Amenities', 'pcs', 9, 18, 100, 400, 28, 'Rooms', [], false, 6],
  ['Room Slippers', 'Guest Room Amenities', 'pair', 22, 5, 60, 250, 15, 'Rooms', [], false, 6],
  ['Bath Towel', 'Linen & Laundry', 'pcs', 380, 5, 40, 150, 1, 'Housekeeping', [], false, 6],
  ['Bedsheet (King)', 'Linen & Laundry', 'pcs', 750, 5, 30, 120, 0.6, 'Housekeeping', [], false, 6],
  ['Liquid Detergent', 'Linen & Laundry', 'L', 110, 18, 20, 80, 3, 'Laundry', ['Hazardous'], false, 6],
  ['Floor Cleaner', 'Housekeeping & Cleaning', 'L', 95, 18, 15, 50, 2.5, 'Housekeeping', ['Hazardous'], false, 6],
  ['Garbage Bags (Large)', 'Housekeeping & Cleaning', 'packet', 120, 18, 10, 40, 2, 'Housekeeping', [], false, 6],
  ['Aluminium Foil 72m', 'Packaging & Disposables', 'roll', 340, 18, 3, 12, 0.4, 'Kitchen', [], false, 0],
  ['Paper Napkins', 'Packaging & Disposables', 'packet', 55, 18, 20, 80, 4, 'Restaurant', [], false, 0],
  ['LPG Cylinder 19kg', 'Fuel & Utilities', 'cylinder', 1750, 18, 2, 6, 0.5, 'Kitchen', ['Hazardous'], false, 7],
  ['Diesel (DG Set)', 'Fuel & Utilities', 'L', 92, 0, 100, 400, 20, 'Maintenance', ['Hazardous'], false, 7],
  ['LED Bulb 9W', 'Maintenance & Engineering', 'pcs', 95, 18, 10, 40, 0.5, 'Maintenance', [], false, 8],
  ['Pool Chlorine Granules', 'Garden & Pool', 'kg', 260, 18, 5, 20, 0.8, 'Garden & Pool', ['Hazardous'], false, 8],
  ['Coconut Massage Oil', 'Spa & Wellness', 'L', 420, 5, 2, 8, 0.25, 'Spa', ['Organic'], false, 6],
  ['Marigold Flowers', 'Pooja & Décor', 'kg', 120, 0, 2, 6, 1, 'Front Office', ['Perishable', 'Local vendor', 'Seasonal'], true, 1],
  ['KOT Thermal Rolls', 'Stationery & Printing', 'roll', 35, 18, 20, 60, 2, 'Restaurant', [], false, 0],
]

const SUPPLIERS: Omit<Supplier, 'id' | 'createdAt'>[] = [
  { name: 'Sharma Wholesale Traders', contactPerson: 'Rakesh Sharma', phone: '+91 98200 11223', gstin: '27AAPFS1234K1Z5', address: 'APMC Market, Vashi' },
  { name: 'Green Valley Sabzi Mandi', contactPerson: 'Imran Shaikh', phone: '+91 98670 44556', address: 'Local Mandi' },
  { name: 'Gokul Dairy', contactPerson: 'Suresh Patil', phone: '+91 99300 77889', gstin: '27AABCG5678L1Z2' },
  { name: 'Coastal Fresh Meats', contactPerson: 'Joseph D\'Souza', phone: '+91 97690 22334' },
  { name: 'Bisleri & Beverages Distributor', contactPerson: 'Anil Mehta', phone: '+91 98111 55667', gstin: '27AAKCB9012M1Z8' },
  { name: 'State Excise Licensed Wine Shop', contactPerson: 'Manager', phone: '+91 98220 99001' },
  { name: 'HotelCare Supplies Pvt Ltd', contactPerson: 'Priya Nair', phone: '+91 98450 33221', email: 'orders@hotelcare.example', gstin: '29AACCH3456N1Z1' },
  { name: 'Bharat Gas & Fuels', contactPerson: 'Desk', phone: '1800 22 4344' },
  { name: 'Ravi Electricals & Hardware', contactPerson: 'Ravi Kumar', phone: '+91 98860 12121', gstin: '29ABEPR7890P1Z4' },
]

function rand(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

export async function loadSampleData() {
  const cats = await db.categories.toArray()
  const labels = await db.labels.toArray()
  const catByName = new Map(cats.map((c) => [c.name, c.id]))
  const labelByName = new Map(labels.map((l) => [l.name, l.id]))
  const r = rand(42)
  const now = Date.now()
  const today = startOfDay()
  const DAYS = 90

  const suppliers: Supplier[] = SUPPLIERS.map((s) => ({ ...s, id: uid(), createdAt: now }))
  const items: Item[] = []
  const txs: Transaction[] = []

  for (const [name, cat, unit, price, gst, reorder, par, daily, dept, lbls, perishable, sIdx] of ROWS) {
    const categoryId = catByName.get(cat) ?? cats[0].id
    const id = uid()
    let stock = 0
    let avg = price
    const leadDays = perishable ? 2 : 7
    const sup = suppliers[sIdx]
    for (let d = DAYS; d >= 0; d--) {
      const day = today - d * DAY
      // seasonal weekend bump (resort occupancy)
      const dow = new Date(day).getDay()
      const occ = dow === 5 || dow === 6 || dow === 0 ? 1.45 : 0.85
      // purchase when below reorder (or at start)
      if (stock <= reorder || (d === DAYS)) {
        const qty = Math.max(1, Math.round((par - stock) * (0.9 + r() * 0.2)))
        const unitCost = round(price * (0.92 + r() * 0.16), 2)
        const total = qty * unitCost
        avg = (Math.max(stock, 0) * avg + total) / (Math.max(stock, 0) + qty)
        stock += qty
        txs.push({
          id: uid(), itemId: id, type: 'purchase', qty, unitCost, gstRate: gst, total, gstAmount: (total * gst) / 100,
          date: day + 9 * 3600e3, supplierId: sup.id, invoiceNo: `INV-${Math.floor(r() * 90000 + 10000)}`,
          expiryDate: perishable ? day + leadDays * 2 * DAY : null, createdAt: now,
        })
      }
      // daily consumption
      const use = round(daily * occ * (0.6 + r() * 0.8), unit === 'kg' || unit === 'L' ? 2 : 0)
      if (use > 0 && stock > 0) {
        const q = Math.min(use, stock)
        stock -= q
        txs.push({
          id: uid(), itemId: id, type: 'issue', qty: q, unitCost: round(avg, 2), gstRate: gst, total: q * avg, gstAmount: 0,
          date: day + 13 * 3600e3, department: dept, createdAt: now,
        })
      }
      // occasional wastage for perishables / breakage for fragile
      if ((perishable && r() < 0.08) || (lbls.includes('Fragile') && r() < 0.03)) {
        const q = round(Math.min(stock, Math.max(perishable ? daily * 0.3 : 1, 0.1)), perishable ? 2 : 0)
        if (q > 0) {
          stock -= q
          txs.push({
            id: uid(), itemId: id, type: 'wastage', qty: q, unitCost: round(avg, 2), gstRate: gst, total: q * avg, gstAmount: 0,
            date: day + 20 * 3600e3, reason: perishable ? (r() < 0.6 ? 'Spoiled' : 'Expired') : 'Damaged / Breakage', createdAt: now,
          })
        }
      }
    }
    // leave a few items deliberately low/out for the dashboard
    if (r() < 0.12) {
      const q = round(stock - reorder * 0.5, 2)
      if (q > 0) {
        stock -= q
        txs.push({ id: uid(), itemId: id, type: 'issue', qty: q, unitCost: round(avg, 2), gstRate: gst, total: q * avg, gstAmount: 0, date: now - 3600e3, department: dept, createdAt: now })
      }
    }
    items.push({
      id, name, sku: name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() + '-' + (100 + items.length),
      categoryId, labelIds: lbls.map((l) => labelByName.get(l)).filter(Boolean) as string[], unit,
      location: dept === 'Bar' ? 'Bar Store' : perishable ? 'Cold Room' : dept === 'Housekeeping' || dept === 'Rooms' || dept === 'Laundry' ? 'Housekeeping Store' : dept === 'Maintenance' || dept === 'Garden & Pool' ? 'Maintenance Store' : 'Main Store',
      currentStock: round(stock), avgCost: round(avg, 4), reorderLevel: reorder, parLevel: par, gstRate: gst,
      supplierId: sup.id, perishable, shelfLifeDays: perishable ? leadDays * 2 : null, active: true, createdAt: now, updatedAt: now,
    })
  }

  await bulkInsert({ suppliers, items, transactions: txs })
}
