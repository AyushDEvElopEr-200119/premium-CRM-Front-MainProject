import { useState } from 'react'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import { quote } from '../pricing'
import type { Airport, VehicleClass } from '../types'
import UsersPage from '../governance/UsersPage'
import { BrandSite } from './BrandSite'
import { Button, Table, Tabs, money } from '../ui'
import { cn } from '../../components/ui'

type Tab = 'pricing' | 'admins' | 'site'

/** Settings → pricing tables, admin users and site settings. */
export default function SettingsPage({ only }: { only?: Tab }) {
  const [tab, setTab] = useState<Tab>('pricing')
  if (only) return only === 'pricing' ? <Pricing /> : only === 'admins' ? <UsersPage /> : <Site />
  return (
    <>
      <Tabs
        id="settings-tab"
        label="Settings section"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pricing', label: 'Pricing' },
          { value: 'admins', label: 'Admin users' },
          { value: 'site', label: 'Site settings' },
        ]}
      />
      {tab === 'pricing' ? <Pricing /> : tab === 'admins' ? <UsersPage /> : <Site />}
    </>
  )
}

const num = (v: string) => (v === '' ? 0 : Number(v))
const cell = 'h-9 w-[92px] rounded-[10px] bg-[var(--tint-2)] px-2.5 text-right text-[13px] tabular-nums text-ink outline-none ring-1 ring-transparent focus:ring-[var(--sys-blue)]'

function Pricing() {
  const { data, actions } = useAdmin()
  const [classes, setClasses] = useState<VehicleClass[]>(data.classes)
  const [airports, setAirports] = useState<Airport[]>(data.airports)
  const dirty = JSON.stringify(classes) !== JSON.stringify(data.classes) || JSON.stringify(airports) !== JSON.stringify(data.airports)
  const invalid = classes.some((c) => [c.baseFare, c.perMile, c.hourly, c.minFare].some((v) => !(v >= 0))) || airports.some((a) => !(a.pickupFee >= 0) || !(a.parking >= 0))
  const setC = (id: string, k: keyof VehicleClass, v: number) => setClasses((xs) => xs.map((c) => (c.id === id ? { ...c, [k]: v } : c)))
  const setA = (code: string, k: keyof Airport, v: number) => setAirports((xs) => xs.map((a) => (a.code === code ? { ...a, [k]: v } : a)))
  const sample = (c: VehicleClass) => quote({ service: 'Airport transfer', classId: c.id, miles: 18, airport: 'LHR', meetGreet: true, pickupAt: '2026-01-01T12:00' }, classes, airports, data.settings).total

  return (
    <>
      <Reveal>
        <Widget
          title="Vehicle classes"
          caption="Fares are base + per mile, never below the minimum; hourly hire has a 2-hour minimum"
          right={
            <>
              <Button
                variant="plain"
                disabled={!dirty}
                onClick={() => {
                  setClasses(data.classes)
                  setAirports(data.airports)
                }}
              >
                Discard
              </Button>
              <Button disabled={!dirty || invalid} onClick={() => actions.savePricing(classes, airports)}>
                Save pricing
              </Button>
            </>
          }
        >
          <Table head={['Class', 'Seats / bags', 'Base £', 'Per mile £', 'Minimum £', 'Hourly £', 'Heathrow 18 mi']} minWidth={820}>
            {classes.map((c) => (
              <tr key={c.id}>
                <td className="whitespace-nowrap">
                  <span className="block font-medium">{c.name}</span>
                  <span className="text-[11.5px] text-muted">{c.example}</span>
                </td>
                <td className="whitespace-nowrap text-muted">
                  {c.passengers} / {c.luggage}
                </td>
                {(['baseFare', 'perMile', 'minFare', 'hourly'] as const).map((k) => (
                  <td key={k}>
                    <input aria-label={`${c.name} ${k}`} className={cn(cell, !(c[k] >= 0) && 'ring-[var(--sys-red)]')} type="number" min={0} step={k === 'perMile' ? 0.1 : 1} value={c[k]} onChange={(e) => setC(c.id, k, num(e.target.value))} />
                  </td>
                ))}
                <td className="font-semibold tabular-nums">{money(sample(c))}</td>
              </tr>
            ))}
          </Table>
        </Widget>
      </Reveal>
      <Reveal>
        <Widget title="Airports" caption="Added to airport transfers on top of the journey fare">
          <Table head={['Airport', 'Code', 'Pickup fee £', 'Parking £']} minWidth={560}>
            {airports.map((a) => (
              <tr key={a.code}>
                <td className="whitespace-nowrap font-medium">{a.name}</td>
                <td className="text-muted">{a.code}</td>
                <td>
                  <input aria-label={`${a.code} pickup fee`} className={cell} type="number" min={0} value={a.pickupFee} onChange={(e) => setA(a.code, 'pickupFee', num(e.target.value))} />
                </td>
                <td>
                  <input aria-label={`${a.code} parking`} className={cell} type="number" min={0} value={a.parking} onChange={(e) => setA(a.code, 'parking', num(e.target.value))} />
                </td>
              </tr>
            ))}
          </Table>
          {dirty && <p className="mt-3 text-[12px] text-[var(--sys-orange)]">You have unsaved pricing changes. New quotes use the saved prices until you save.</p>}
        </Widget>
      </Reveal>
    </>
  )
}

function Site() {
  return <BrandSite />
}
