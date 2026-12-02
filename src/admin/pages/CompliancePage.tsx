import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, Send } from 'lucide-react'
import { Reveal } from '../../components/motion'
import Widget from '../../layouts/glass/Widget'
import { useAdmin } from '../store'
import { Button, Chip, Empty, Initials, StatTiles, Table, Tabs, fmtDate, daysUntil } from '../ui'

type Doc = { key: string; driverId: number; driver: string; phone: string; doc: string; expiry: string; days: number; warn: number }
type View = 'attention' | 'expired' | 'all'

/** Driver Compliance: every driver and vehicle document with its expiry, and reminders. */
export default function CompliancePage({ go }: { go: (id: string) => void }) {
  const { data, actions, session } = useAdmin()
  const cfg = data.forms.compliance ?? {}
  const [view, setView] = useState<View>('attention')
  const n = (k: string, d: number) => Number(cfg[k] ?? d)

  const docs: Doc[] = data.drivers.flatMap((d) => {
    const v = d.vehicleId ? data.vehicles.find((x) => x.id === d.vehicleId) : undefined
    const list: [string, string, number][] = [
      ['PCO licence', d.pcoExpiry, n('pcoWarnDays', 30)],
      ['Driving licence', d.licenceExpiry, n('licenceWarnDays', 30)],
    ]
    if (v) list.push([`MOT · ${v.reg}`, v.motExpiry, n('motWarnDays', 21)], [`Insurance · ${v.reg}`, v.insuranceExpiry, n('insuranceWarnDays', 21)])
    return list.map(([doc, expiry, warn]) => ({ key: `${d.id}-${doc}`, driverId: d.id, driver: d.name, phone: d.phone, doc, expiry, days: daysUntil(expiry), warn }))
  })
  const expired = docs.filter((x) => x.days < 0)
  const due = docs.filter((x) => x.days >= 0 && x.days <= x.warn)
  const rows = (view === 'expired' ? expired : view === 'attention' ? [...expired, ...due] : docs).sort((a, b) => a.days - b.days)
  const reminders = data.records.reminders ?? []
  const lastSent = (x: Doc) => reminders.filter((r) => r.driver === x.driver && r.document === label(x)).sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt)))[0]
  const driversOk = data.drivers.filter((d) => !docs.some((x) => x.driverId === d.id && x.days <= x.warn)).length

  const label = (x: Doc) => (x.doc.startsWith('MOT') ? 'Vehicle MOT' : x.doc.startsWith('Insurance') ? 'Vehicle insurance' : x.doc)
  const log = (x: Doc, message: string) =>
    actions.saveRecord('reminders', { id: 0, driver: x.driver, document: label(x), channel: String(cfg.reminderChannel ?? 'Email'), sentAt: new Date().toISOString().slice(0, 16), sentBy: session?.name ?? 'Admin', status: 'Delivered' }, message)
  const remind = (x: Doc) => log(x, `Reminder sent to ${x.driver}`)
  const remindAll = () => [...expired, ...due].forEach((x, i, a) => log(x, i === a.length - 1 ? `${a.length} reminders sent` : ''))

  return (
    <>
      <StatTiles
        items={[
          { label: 'Expired', value: expired.length, color: 'var(--sys-red)', icon: <AlertTriangle size={13} />, note: 'Documents past expiry' },
          { label: 'Due soon', value: due.length, color: 'var(--sys-orange)', icon: <Clock size={13} />, note: 'Inside the warning window' },
          { label: 'Fully compliant', value: driversOk, color: 'var(--sys-green)', icon: <CheckCircle2 size={13} />, note: `of ${data.drivers.length} drivers` },
          { label: 'Reminders sent', value: reminders.length, color: 'var(--sys-blue)', icon: <Send size={13} />, note: 'See Reminder History' },
        ]}
      />
      <Reveal>
        <Widget
          title="Documents"
          caption="Warning windows are set in Compliance Settings"
          right={
            <>
              <Button variant="plain" onClick={() => go('drivers/compliance-settings')}>
                Settings
              </Button>
              <Button disabled={!expired.length && !due.length} onClick={remindAll}>
                <Send size={15} /> <span className="hidden sm:inline">Remind all</span>
              </Button>
            </>
          }
        >
          <Tabs
            id="compliance-view"
            label="Compliance view"
            value={view}
            onChange={setView}
            options={[
              { value: 'attention', label: `Needs attention (${expired.length + due.length})` },
              { value: 'expired', label: `Expired (${expired.length})` },
              { value: 'all', label: `All documents (${docs.length})` },
            ]}
          />
          <div className="mt-3">
            <Table head={['Driver', 'Document', 'Expiry', 'Status', 'Last reminder', '']} minWidth={760} empty={!rows.length && <Empty>Every document is in date.</Empty>}>
              {rows.map((x) => {
                const last = lastSent(x)
                return (
                  <tr key={x.key}>
                    <td className="whitespace-nowrap">
                      <span className="flex items-center gap-2.5">
                        <Initials name={x.driver} size={30} color="var(--sys-blue)" />
                        <span>
                          <span className="block font-medium">{x.driver}</span>
                          <span className="block text-[11.5px] text-muted">{x.phone}</span>
                        </span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap">{x.doc}</td>
                    <td className="whitespace-nowrap">{fmtDate(x.expiry)}</td>
                    <td>
                      <Chip color={x.days < 0 ? 'var(--sys-red)' : x.days <= x.warn ? 'var(--sys-orange)' : 'var(--sys-green)'}>{x.days < 0 ? `Expired ${-x.days}d ago` : x.days <= x.warn ? `${x.days} days left` : 'Valid'}</Chip>
                    </td>
                    <td className="whitespace-nowrap text-muted">{last ? `${fmtDate(String(last.sentAt))} · ${String(last.channel)}` : '—'}</td>
                    <td className="text-right">
                      {x.days <= x.warn && (
                        <Button variant="plain" className="ml-auto h-8 px-3 text-[12px]" onClick={() => remind(x)}>
                          Send reminder
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </Table>
          </div>
        </Widget>
      </Reveal>
    </>
  )
}
