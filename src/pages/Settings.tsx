import { useEffect, useRef, useState } from 'react'
import { Download, Upload, X, Plus, Sparkles, AlertTriangle, Smartphone } from 'lucide-react'
import { exportBackup, importBackup, resetData, updateSettings } from '../lib/db'
import { useItems, useSettings } from '../lib/hooks'
import { loadSampleData } from '../lib/sample'
import { Button, Card, Field, Input, PageHeader, confirmAction, toast } from '../components/ui'
import { downloadFile } from '../lib/utils'
import { useInstallPrompt } from '../lib/pwa'

export default function Settings() {
  const settings = useSettings()
  const items = useItems()
  const [name, setName] = useState(settings.resortName)
  const [days, setDays] = useState(String(settings.expiryAlertDays))
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const install = useInstallPrompt()

  useEffect(() => { setName(settings.resortName); setDays(String(settings.expiryAlertDays)) }, [settings.resortName, settings.expiryAlertDays])

  const update = (patch: Partial<typeof settings>) => updateSettings(patch).catch((e: Error) => toast(e.message, 'err'))

  return (
    <div>
      <PageHeader title="Settings" />
      <div className="space-y-4 px-4 md:max-w-2xl md:px-8">
        <Card className="space-y-4 p-4">
          <h3 className="font-semibold">Property</h3>
          <Field label="Resort name"><Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && update({ resortName: name.trim() })} /></Field>
          <Field label="Expiry alert window (days)"><Input type="number" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} onBlur={() => update({ expiryAlertDays: Math.max(1, Number(days) || 7) })} /></Field>
        </Card>

        <ListEditor title="Departments" hint="Who stock is issued to" values={settings.departments} onChange={(departments) => update({ departments })} />
        <ListEditor title="Store locations" hint="Where items are kept" values={settings.locations} onChange={(locations) => update({ locations })} />

        {(install.canInstall || install.isIOS) && !install.installed && (
          <Card className="p-4">
            <h3 className="flex items-center gap-2 font-semibold"><Smartphone size={18} />Install on phone</h3>
            {install.canInstall ? (
              <><p className="mt-1 text-sm text-muted">Add Store Room to your home screen for one-tap, full-screen access, even offline.</p>
                <Button className="mt-3" onClick={install.prompt}>Install app</Button></>
            ) : (
              <p className="mt-1 text-sm text-muted">In Safari, tap <b>Share</b> → <b>Add to Home Screen</b>. In Chrome, tap <b>⋮</b> → <b>Add to Home screen</b>.</p>
            )}
          </Card>
        )}

        <Card className="space-y-3 p-4">
          <h3 className="font-semibold">Data & backup</h3>
          <p className="text-sm text-muted">
            Data is saved securely in the cloud (Supabase) and cached on this device for fast, offline viewing. Export a JSON backup now and then for safekeeping.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={async () => {
              const data = await exportBackup()
              downloadFile(`store-room-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data), 'application/json')
            }}><Download size={16} />Export backup</Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload size={16} />Restore backup</Button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = ''
              if (!f || !confirmAction('Restoring replaces ALL current data on this device. Continue?')) return
              try { await importBackup(JSON.parse(await f.text())); toast('Backup restored') } catch (err) { toast((err as Error).message, 'err') }
            }} />
          </div>
        </Card>

        <Card className="space-y-3 p-4">
          <h3 className="flex items-center gap-2 font-semibold"><Sparkles size={18} />Demo data</h3>
          <p className="text-sm text-muted">55 typical resort items with 90 days of purchases, issues and wastage, to explore the dashboard.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={busy || items.length > 0} onClick={async () => { setBusy(true); try { await loadSampleData(); toast('Demo data loaded') } catch (e) { toast((e as Error).message, 'err') } finally { setBusy(false) } }}>Load demo data</Button>
            <Button variant="danger" disabled={busy || items.length === 0} onClick={async () => {
              if (!confirmAction('Delete ALL items, suppliers and stock history? Categories & labels are kept.')) return
              setBusy(true); try { await resetData(true); toast('Inventory cleared') } finally { setBusy(false) }
            }}>Clear items & history</Button>
          </div>
        </Card>

        <Card className="border-red-200 p-4">
          <h3 className="flex items-center gap-2 font-semibold text-red-700"><AlertTriangle size={18} />Reset app</h3>
          <p className="mt-1 text-sm text-muted">Wipes all data in the cloud database, including categories and labels, and restores defaults.</p>
          <Button variant="danger" className="mt-3" disabled={busy} onClick={async () => {
            if (!confirmAction('Erase ALL data (items, history, categories, labels) from the cloud? This cannot be undone.')) return
            setBusy(true); try { await resetData(false); toast('App reset') } finally { setBusy(false) }
          }}>Reset everything</Button>
        </Card>
        <p className="pb-4 text-center text-xs text-muted">Store Room · Resort inventory tracker</p>
      </div>
    </div>
  )
}

function ListEditor({ title, hint, values, onChange }: { title: string; hint: string; values: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState('')
  const add = () => { const s = v.trim(); if (s && !values.includes(s)) onChange([...values, s]); setV('') }
  return (
    <Card className="p-4">
      <h3 className="font-semibold">{title}</h3>
      <p className="text-xs text-muted">{hint}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {values.map((x) => (
          <span key={x} className="flex h-9 items-center gap-1 rounded-full border border-sand-200 bg-sand-50 pl-3 pr-1 text-sm">
            {x}
            <button onClick={() => onChange(values.filter((y) => y !== x))} className="flex h-7 w-7 items-center justify-center rounded-full text-muted active:bg-sand-200" aria-label={`Remove ${x}`}><X size={14} /></button>
          </span>
        ))}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); add() }}>
        <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={`Add ${title.toLowerCase().replace(/s$/, '')}`} className="flex-1" />
        <Button type="submit" variant="secondary" className="h-12"><Plus size={18} /></Button>
      </form>
    </Card>
  )
}
