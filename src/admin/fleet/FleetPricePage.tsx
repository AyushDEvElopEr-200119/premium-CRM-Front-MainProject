import { useState } from 'react'
import { saveFleetRecord } from '../fleetApi'
import { Plus, Trash2, Upload } from 'lucide-react'
import { FleetImport } from '../pages/FleetImport'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import type { Rec, VehicleClass } from '../types'
import { Button, Chip, Confirm, Empty, Field, Input, SelectInput, Sheet, Table, money } from '../ui'
import { useFleetBrand } from '../brandChoice'
import { tierBrandName } from '../fleetBrand'

type Band = { startMiles: string; endMiles: string; price: string }
type Draft = {
  id: number
  fleetTypeId: string
  status: 'Active' | 'Inactive'
  bands: Band[]
  nightStart: string
  nightEnd: string
  nightSurcharge: string
  hourlyPrice: string
  stopChargePerMile: string
  waitingChargePerHour: string
  centralLondonCharge: string
  airportPickupCharge: string
  airportDropoffCharge: string
}

const CHARGES: { key: keyof Draft; label: string }[] = [
  { key: 'nightSurcharge', label: 'Night time surcharge' },
  { key: 'hourlyPrice', label: 'Hourly price (£)' },
  { key: 'stopChargePerMile', label: 'Stop charge per mile (£)' },
  { key: 'waitingChargePerHour', label: 'Waiting charge per hour (£)' },
  { key: 'centralLondonCharge', label: 'Central London (Zone 1) charge (£)' },
  { key: 'airportPickupCharge', label: 'Airport pick up charge (£)' },
  { key: 'airportDropoffCharge', label: 'Airport drop off charge (£)' },
]

const blank = (): Draft => ({
  id: 0,
  fleetTypeId: '',
  status: 'Active',
  bands: [
    { startMiles: '0', endMiles: '10', price: '3' },
    { startMiles: '10', endMiles: '', price: '2.5' },
  ],
  nightStart: '23:00',
  nightEnd: '05:00',
  nightSurcharge: '1.3',
  hourlyPrice: '55',
  stopChargePerMile: '1.5',
  waitingChargePerHour: '20',
  centralLondonCharge: '15',
  airportPickupCharge: '10',
  airportDropoffCharge: '10',
})

function readBands(raw: unknown): Band[] {
  try {
    const parsed = JSON.parse(String(raw || '[]')) as { startMiles?: number; endMiles?: number | null; price?: number }[]
    if (!Array.isArray(parsed) || !parsed.length) return [{ startMiles: '0', endMiles: '', price: '0' }]
    return parsed.map((band) => ({
      startMiles: String(band.startMiles ?? ''),
      endMiles: band.endMiles == null ? '' : String(band.endMiles),
      price: String(band.price ?? ''),
    }))
  } catch {
    return [{ startMiles: '0', endMiles: '', price: '0' }]
  }
}

function fromRec(row: Rec): Draft {
  return {
    id: row.id,
    fleetTypeId: String(row.fleetTypeId ?? ''),
    status: row.status === 'Inactive' ? 'Inactive' : 'Active',
    bands: readBands(row.bands),
    nightStart: String(row.nightStart ?? ''),
    nightEnd: String(row.nightEnd ?? ''),
    nightSurcharge: String(row.nightSurcharge ?? ''),
    hourlyPrice: String(row.hourlyPrice ?? ''),
    stopChargePerMile: String(row.stopChargePerMile ?? ''),
    waitingChargePerHour: String(row.waitingChargePerHour ?? ''),
    centralLondonCharge: String(row.centralLondonCharge ?? ''),
    airportPickupCharge: String(row.airportPickupCharge ?? ''),
    airportDropoffCharge: String(row.airportDropoffCharge ?? ''),
  }
}

const timeOk = (value: string) => /^(\d{1,2}):([0-5]\d)(?:\s*([AaPp][Mm]))?$/.test(value.trim())
const amountOk = (value: string, max = 999999.99) => {
  if (value.trim() === '' || !Number.isFinite(Number(value))) return false
  const n = Number(value)
  return n >= 0 && n <= max
}

function problem(draft: Draft, rows: Rec[]) {
  if (!draft.fleetTypeId) return 'Choose a fleet type.'
  if (rows.some((row) => row.id !== draft.id && String(row.fleetTypeId) === draft.fleetTypeId)) return 'This fleet type already has a price.'
  if (!draft.bands.length) return 'Add at least one mile band.'
  const bands = draft.bands.map((band) => ({
    start: Number(band.startMiles),
    end: band.endMiles.trim() === '' ? null : Number(band.endMiles),
    price: Number(band.price),
  }))
  for (const band of bands) {
    if (!Number.isInteger(band.start) || band.start < 0) return 'Start miles must be a whole number from 0.'
    if (band.end != null && (!Number.isInteger(band.end) || band.end <= band.start)) return 'End miles must be greater than start miles. Leave it empty for no limit.'
    if (!Number.isFinite(band.price) || band.price < 0) return 'Each band needs a price.'
  }
  const sorted = [...bands].sort((a, b) => a.start - b.start || (a.end ?? Infinity) - (b.end ?? Infinity))
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].end == null && i !== sorted.length - 1) return 'Only the last mile band can have no end miles.'
    const previous = sorted[i - 1]
    if (previous && (previous.end == null || sorted[i].start < previous.end)) return 'Mile bands must not overlap.'
  }
  if (!timeOk(draft.nightStart)) return 'Start night time should look like 23:00 or 11:00 PM.'
  if (!timeOk(draft.nightEnd)) return 'End night time should look like 05:00 or 05:00 AM.'
  if (!amountOk(draft.nightSurcharge, 100)) return 'Night surcharge is a multiple from 0 to 100.'
  for (const charge of CHARGES) {
    if (charge.key === 'nightSurcharge') continue
    if (!amountOk(String(draft[charge.key]))) return `${charge.label.replace(' (£)', '')} needs a price of 0 or more.`
  }
  return ''
}

/** Fleets → Fleet Price. Signed in, the sheet is stored on the fleet API. */
export default function FleetPricePage() {
  const { data, actions, session } = useAdmin()
  const rows = data.records.fleetPrices ?? []
  const fleet = useFleetBrand()
  // Prices follow their fleet type's brand: only the header brand's fleet types can be priced here
  const types = (session?.apiId ? data.classes.filter((item) => item.apiId) : data.classes).filter((item) => fleet.visible(item.serviceTier ?? 'TRANSFER'))
  const typeId = (item: VehicleClass) => item.apiId || item.id
  const [edit, setEdit] = useState<{ draft: Draft; open: boolean } | null>(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<Rec | null>(null)
  const [importer, setImporter] = useState(false)
  const nameOf = (id: string) => {
    const found = data.classes.find((item) => item.apiId === id || item.id === id)
    if (!found) return id
    return fleet.all ? `${found.name} · ${tierBrandName(found.serviceTier ?? 'TRANSFER')}` : found.name
  }

  async function save() {
    if (!edit || saving) return
    const message = problem(edit.draft, rows)
    if (message) return setErr(message)
    const draft = edit.draft
    const bands = draft.bands
      .map((band) => ({
        startMiles: Number(band.startMiles),
        endMiles: band.endMiles.trim() === '' ? null : Number(band.endMiles),
        price: Number(band.price),
      }))
      .sort((a, b) => a.startMiles - b.startMiles)
    const current = rows.find((row) => row.id === draft.id)
    const rec: Rec = {
      id: draft.id,
      ...(current?.apiId ? { apiId: current.apiId } : {}),
      fleetTypeId: draft.fleetTypeId,
      status: draft.status,
      bands: JSON.stringify(bands),
      nightStart: draft.nightStart.trim(),
      nightEnd: draft.nightEnd.trim(),
      nightSurcharge: Number(draft.nightSurcharge),
      hourlyPrice: Number(draft.hourlyPrice),
      stopChargePerMile: Number(draft.stopChargePerMile),
      waitingChargePerHour: Number(draft.waitingChargePerHour),
      centralLondonCharge: Number(draft.centralLondonCharge),
      airportPickupCharge: Number(draft.airportPickupCharge),
      airportDropoffCharge: Number(draft.airportDropoffCharge),
    }
    if (!session?.apiId) {
      actions.saveRecord('fleetPrices', rec, draft.id ? 'Fleet price updated' : 'Fleet price added')
      setEdit(null)
      return
    }
    setSaving(true)
    try {
      await saveFleetRecord('fleetPrices', rec, data.classes)
      await actions.reloadFleet()
      setEdit(null)
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Couldn’t save that fleet price')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Reveal>
      <Widget
        title="Fleet prices"
        caption="Mile bands, night times and the charges for one fleet type"
        right={
          <span className="flex gap-2">
            <Button variant="plain" onClick={() => setImporter(true)} aria-label="Import CSV"><Upload size={15} /> Import</Button>
            <Button onClick={() => { setErr(''); setEdit({ draft: { ...blank(), fleetTypeId: types[0] ? typeId(types[0]) : '' }, open: true }) }}>
              <Plus size={15} /> Add price
            </Button>
          </span>
        }
      >
        <Table head={['Fleet type', 'Bands', 'Hourly', 'Night', 'Status', '']} empty={!rows.length && <Empty>No fleet prices yet.</Empty>} minWidth={720}>
          {rows.map((row) => (
            <tr key={row.id} className="cursor-pointer" onClick={() => { setErr(''); setEdit({ draft: fromRec(row), open: true }) }}>
              <td className="font-medium">{nameOf(String(row.fleetTypeId ?? ''))}</td>
              <td className="tabular-nums">{readBands(row.bands).length}</td>
              <td className="tabular-nums">{money(Number(row.hourlyPrice) || 0)}</td>
              <td className="whitespace-nowrap text-muted">{String(row.nightStart ?? '')} – {String(row.nightEnd ?? '')}</td>
              <td><Chip color={row.status === 'Inactive' ? 'var(--sys-gray)' : 'var(--sys-green)'}>{String(row.status || 'Active')}</Chip></td>
              <td className="text-right" onClick={(e) => e.stopPropagation()}>
                <button type="button" aria-label={`Delete ${nameOf(String(row.fleetTypeId ?? ''))} price`} onClick={() => setDel(row)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
                  <Trash2 size={14} />
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Widget>
      <FleetImport kind="prices" open={importer} onClose={() => setImporter(false)} />

      <Sheet
        open={!!edit?.open}
        onClose={() => setEdit(null)}
        width={640}
        title={edit?.draft.id ? 'Edit fleet price' : 'Add fleet price'}
        sub="One price for each fleet type. Leave the last end miles empty for no limit."
        onSubmit={save}
        footer={<><Button variant="plain" className="ml-auto" onClick={() => setEdit(null)}>Cancel</Button><Button type="submit" disabled={saving}>Save</Button></>}
      >
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fleet type">
              <SelectInput value={edit.draft.fleetTypeId} onChange={(e) => setEdit({ ...edit, draft: { ...edit.draft, fleetTypeId: e.target.value } })}>
                {types.map((item) => <option key={item.apiId || item.id} value={typeId(item)}>{fleet.all ? `${item.name} · ${tierBrandName(item.serviceTier ?? 'TRANSFER')}` : item.name}</option>)}
              </SelectInput>
            </Field>
            <Field label="Status">
              <SelectInput value={edit.draft.status} onChange={(e) => setEdit({ ...edit, draft: { ...edit.draft, status: e.target.value === 'Inactive' ? 'Inactive' : 'Active' } })}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </SelectInput>
            </Field>
            <div className="col-span-2">
              <p className="mb-2 text-[12.5px] font-medium text-ink/80">Pricing structure</p>
              <div className="flex flex-col gap-2">
                {edit.draft.bands.map((band, index) => (
                  <div key={index} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
                    <Input aria-label={`Start miles ${index + 1}`} inputMode="numeric" value={band.startMiles} placeholder="Start miles" onChange={(e) => setEdit({ ...edit, draft: { ...edit.draft, bands: edit.draft.bands.map((item, i) => i === index ? { ...item, startMiles: e.target.value } : item) } })} />
                    <Input aria-label={`End miles ${index + 1}`} inputMode="numeric" value={band.endMiles} placeholder="End miles" onChange={(e) => setEdit({ ...edit, draft: { ...edit.draft, bands: edit.draft.bands.map((item, i) => i === index ? { ...item, endMiles: e.target.value } : item) } })} />
                    <Input aria-label={`Price ${index + 1}`} inputMode="decimal" value={band.price} placeholder="Price £" onChange={(e) => setEdit({ ...edit, draft: { ...edit.draft, bands: edit.draft.bands.map((item, i) => i === index ? { ...item, price: e.target.value } : item) } })} />
                    <button type="button" aria-label={`Remove band ${index + 1}`} disabled={edit.draft.bands.length === 1} onClick={() => setEdit({ ...edit, draft: { ...edit.draft, bands: edit.draft.bands.filter((_, i) => i !== index) } })} className="grid size-11 place-items-center rounded-[12px] text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)] disabled:opacity-40">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
                <Button variant="plain" className="h-9 self-start px-3 text-[12.5px]" onClick={() => setEdit({ ...edit, draft: { ...edit.draft, bands: [...edit.draft.bands, { startMiles: '', endMiles: '', price: '' }] } })}>
                  <Plus size={14} /> Add band
                </Button>
              </div>
            </div>
            <Field label="Start night time" hint="23:00 or 11:00 PM">
              <Input value={edit.draft.nightStart} onChange={(e) => setEdit({ ...edit, draft: { ...edit.draft, nightStart: e.target.value } })} />
            </Field>
            <Field label="End night time" hint="05:00 or 05:00 AM">
              <Input value={edit.draft.nightEnd} onChange={(e) => setEdit({ ...edit, draft: { ...edit.draft, nightEnd: e.target.value } })} />
            </Field>
            {CHARGES.map((charge) => (
              <Field key={charge.key} label={charge.label} hint={charge.key === 'nightSurcharge' ? 'Multiple of the day price, for example 1.3' : undefined}>
                <Input inputMode="decimal" value={String(edit.draft[charge.key])} onChange={(e) => setEdit({ ...edit, draft: { ...edit.draft, [charge.key]: e.target.value } })} />
              </Field>
            ))}
            {err && <p className="col-span-2 text-[12.5px] text-[var(--sys-red)]">{err}</p>}
          </div>
        )}
      </Sheet>
      <Confirm open={!!del} onClose={() => setDel(null)} title="Delete this fleet price?" body="The mile bands for this fleet type are removed." confirmLabel="Delete" danger onConfirm={() => del && actions.deleteRecord('fleetPrices', del.id)} />
    </Reveal>
  )
}
