import { useState } from 'react'
import { ArrowRight, Mail, Pencil, Phone, Plane, UserMinus } from 'lucide-react'
import { brands } from '../../data/ceo'
import { Avatar } from '../../components/ui'
import { useAdmin, useLookups } from '../store'
import { bookingColor, nextStatus, paidColor } from '../status'
import type { Booking } from '../types'
import { Button, Chip, Confirm, Field, Initials, Rows, SectionTitle, SelectInput, Sheet, fmtDay, fmtTime, money } from '../ui'

const ACTIVE = ['Assigned', 'On the way', 'In progress']

/** Booking details with the dispatcher's actions: assign, progress status, take payment, edit, cancel. */
export default function BookingDetail({ booking, open, onClose, onEdit }: { booking: Booking | null; open: boolean; onClose: () => void; onEdit: (b: Booking) => void }) {
  const { data, actions, notify } = useAdmin()
  const L = useLookups()
  const [driverPick, setDriverPick] = useState<string>('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('Customer changed plans')
  const [refund, setRefund] = useState(true)

  const b = booking ? (L.booking.get(booking.id) ?? booking) : null

  const content = b && (() => {
    const c = L.customer.get(b.customerId)
    const cls = L.cls.get(b.classId)
    const driver = b.driverId ? L.driver.get(b.driverId) : null
    const vehicle = b.vehicleId ? L.vehicle.get(b.vehicleId) : null
    const brand = brands.find((x) => x.id === b.brand)
    const done = b.status === 'Completed' || b.status === 'Cancelled'
    const next = nextStatus[b.status]

    // Drivers that can take this job: active, with an available car of the right class
    const t = new Date(b.pickupAt).getTime()
    const candidates = data.drivers
      .filter((d) => d.status === 'Active' && d.vehicleId)
      .map((d) => {
        const v = L.vehicle.get(d.vehicleId!)!
        const clash = data.bookings.find(
          (o) => o.id !== b.id && o.driverId === d.id && !['Completed', 'Cancelled'].includes(o.status) && Math.abs(new Date(o.pickupAt).getTime() - t) < 2 * 3600_000,
        )
        return { d, v, clash, fits: v.classId === b.classId && v.status === 'Available' }
      })
      .filter((x) => x.fits)
      .sort((a, z) => Number(!!a.clash) - Number(!!z.clash) || z.d.rating - a.d.rating)

    return (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <Chip color={bookingColor[b.status]}>{b.status}</Chip>
          {b.handover && <Chip color={b.handover === 'Operationally ready' ? 'var(--sys-green)' : 'var(--sys-orange)'}>{b.handover}</Chip>}
          <Chip color={paidColor[b.paid]}>
            {b.paid} · {b.payment}
          </Chip>
          {brand && <Chip color={brand.color}>{brand.name}</Chip>}
          {b.handover === 'Commercially confirmed' && (
            <Button className="ml-auto" onClick={() => void actions.markBookingReady(b.id).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Couldn’t mark it ready', 'error'))}>Mark operationally ready</Button>
          )}
        </div>

        <div className="mt-4 rounded-[18px] bg-[var(--tint-1)] p-4">
          <p className="text-[12px] font-medium text-muted">
            {fmtDay(b.pickupAt)} · {fmtTime(b.pickupAt)} · {b.service}
            {b.hours ? ` · ${b.hours} h` : b.miles ? ` · ${b.miles} mi` : ''}
          </p>
          <ol className="relative mt-3 flex flex-col gap-3 pl-5 text-[13.5px] font-medium before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-[var(--tint-line)]">
            <li className="relative">
              <span className="absolute -left-5 top-1.5 size-[11px] rounded-full border-2 border-[var(--sys-green)] bg-[var(--raised)]" />
              {b.pickup}
            </li>
            <li className="relative">
              <span className="absolute -left-5 top-1.5 size-[11px] rounded-full bg-[var(--sys-red)]" />
              {b.dropoff}
            </li>
          </ol>
          {b.flight && (
            <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-muted">
              <Plane size={14} /> Flight {b.flight}
              {b.meetGreet && ' · Meet & greet'}
            </p>
          )}
        </div>

        {!done && (
          <div className="mt-4 flex flex-wrap gap-2">
            {next && (
              <Button onClick={() => actions.setStatus(b.id, next)}>
                Mark {next.toLowerCase()} <ArrowRight size={15} />
              </Button>
            )}
            {b.paid === 'Unpaid' && b.payment !== 'Account' && (
              <Button variant="plain" onClick={() => actions.markPaid(b.id)}>
                Record payment
              </Button>
            )}
            <Button variant="plain" onClick={() => onEdit(b)}>
              <Pencil size={14} /> Edit
            </Button>
            <Button variant="danger" onClick={() => setCancelOpen(true)}>
              Cancel job
            </Button>
          </div>
        )}

        <SectionTitle>Driver & vehicle</SectionTitle>
        {driver ? (
          <div className="flex items-center gap-3 rounded-[16px] bg-[var(--tint-1)] p-3">
            {driver.avatar ? <Avatar id={driver.avatar} size={40} /> : <Initials name={driver.name} size={40} />}
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold">{driver.name}</p>
              <p className="truncate text-[12px] text-muted">
                {vehicle ? `${vehicle.make} ${vehicle.model} · ${vehicle.reg}` : 'No vehicle'} · ★ {driver.rating}
              </p>
            </div>
            <a href={`tel:${driver.phone.replace(/\s/g, '')}`} aria-label={`Call ${driver.name}`} className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] text-[var(--sys-blue-ink)]">
              <Phone size={14} />
            </a>
            {!done && (
              <button type="button" onClick={() => actions.unassign(b.id)} aria-label="Remove driver" className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] text-muted hover:text-[var(--sys-red)]">
                <UserMinus size={14} />
              </button>
            )}
          </div>
        ) : done ? (
          <p className="text-[13px] text-muted">No driver was assigned.</p>
        ) : (
          <div className="flex flex-col gap-2 rounded-[16px] bg-[var(--tint-1)] p-3">
            <Field label={`Assign a ${cls?.name ?? ''} driver`} hint={candidates.length ? 'Drivers busy within 2 hours of this pickup are marked' : undefined}>
              <SelectInput value={driverPick} onChange={(e) => setDriverPick(e.target.value)}>
                <option value="">{candidates.length ? 'Choose driver…' : 'No available driver with this car class'}</option>
                {candidates.map(({ d, v, clash }) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {v.reg} · ★{d.rating}
                    {clash ? ` — busy ${fmtTime(clash.pickupAt)}` : ''}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Button
              disabled={!driverPick}
              onClick={() => {
                const d = data.drivers.find((x) => x.id === Number(driverPick))!
                actions.assign(b.id, d.id, d.vehicleId!)
                setDriverPick('')
              }}
            >
              Assign driver
            </Button>
          </div>
        )}

        <SectionTitle>Passenger</SectionTitle>
        <div className="flex items-center gap-3 rounded-[16px] bg-[var(--tint-1)] p-3">
          <Initials name={c?.name ?? '?'} size={40} color="var(--sys-blue)" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold">{c?.name}</p>
            <p className="truncate text-[12px] text-muted">
              {b.passengers} pax · {b.luggage} bags{c?.accountId ? ` · ${L.account.get(c.accountId)?.company}` : ''}
            </p>
          </div>
          {c?.phone && (
            <a href={`tel:${c.phone.replace(/\s/g, '')}`} aria-label={`Call ${c.name}`} className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] text-[var(--sys-blue-ink)]">
              <Phone size={14} />
            </a>
          )}
          {c?.email && (
            <a href={`mailto:${c.email}`} aria-label={`Email ${c.name}`} className="grid size-8 place-items-center rounded-full bg-[var(--tint-2)] text-[var(--sys-blue-ink)]">
              <Mail size={14} />
            </a>
          )}
        </div>

        <SectionTitle>Booking</SectionTitle>
        <Rows
          rows={[
            ['Vehicle class', cls?.name ?? b.classId],
            ['Fare', money(b.fare)],
            ['Payment', `${b.payment} · ${b.paid}`],
            ['Booked', `${fmtDay(b.createdAt)} ${fmtTime(b.createdAt)}`],
            ...(b.handover ? ([['Handover', b.handover]] as [string, string][]) : []),
            ...(b.notes ? ([['Notes', b.notes]] as [string, string][]) : []),
            ...(b.cancelReason ? ([['Cancelled because', b.cancelReason]] as [string, string][]) : []),
          ]}
        />

        <Confirm
          open={cancelOpen}
          onClose={() => setCancelOpen(false)}
          title={`Cancel ${b.ref}?`}
          body="The driver is released and the customer can be refunded."
          confirmLabel="Cancel booking"
          danger
          onConfirm={() => actions.cancel(b.id, reason, refund)}
        >
          <div className="mt-4 flex flex-col gap-3">
            <Field label="Reason">
              <SelectInput value={reason} onChange={(e) => setReason(e.target.value)}>
                {['Customer changed plans', 'Flight cancelled', 'Duplicate booking', 'No driver available', 'Customer no-show'].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </SelectInput>
            </Field>
            {b.paid === 'Paid' && (
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} className="size-4 accent-[var(--sys-blue)]" />
                Refund {money(b.fare)} to the customer
              </label>
            )}
          </div>
        </Confirm>
      </>
    )
  })()

  return (
    <Sheet open={open} onClose={onClose} title={b?.ref ?? ''} sub={b && ACTIVE.includes(b.status) ? 'Live job' : b ? `Created ${fmtDay(b.createdAt)}` : undefined} width={500}>
      {content}
    </Sheet>
  )
}
