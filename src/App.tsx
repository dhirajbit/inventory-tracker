import { lazy, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import Layout from './components/Layout'
import { StockSheetProvider, useStockSheet } from './components/StockSheet'
import { ToastHost } from './components/ui'
import { AuthGate } from './components/Auth'
import Items from './pages/Items'
import Categories from './pages/Categories'
import History from './pages/History'
import Suppliers from './pages/Suppliers'
import Settings from './pages/Settings'
import More from './pages/More'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const ItemDetail = lazy(() => import('./pages/ItemDetail'))

/** Home-screen shortcut "/?entry=1" opens the stock entry sheet directly. */
function ShortcutHandler() {
  const [sp] = useSearchParams()
  const open = useStockSheet()
  const nav = useNavigate()
  useEffect(() => {
    if (sp.get('entry') === '1') { open(); nav('/', { replace: true }) }
  }, [sp, open, nav])
  return null
}

export default function App() {
  return (
    <AuthGate>
      <BrowserRouter>
        <StockSheetProvider>
          <ShortcutHandler />
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="items" element={<Items />} />
              <Route path="items/:id" element={<ItemDetail />} />
              <Route path="categories" element={<Categories />} />
              <Route path="history" element={<History />} />
              <Route path="suppliers" element={<Suppliers />} />
              <Route path="settings" element={<Settings />} />
              <Route path="more" element={<More />} />
              <Route path="*" element={<Dashboard />} />
            </Route>
          </Routes>
        </StockSheetProvider>
      </BrowserRouter>
      <ToastHost />
    </AuthGate>
  )
}
