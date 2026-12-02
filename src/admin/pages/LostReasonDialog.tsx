import { useState } from 'react'
import { lostReasonOptions, type LeadSettings } from '../leads'
import { Confirm, Field, SelectInput } from '../ui'

/** Picks the reason a lead or opportunity is marked lost. */
export function LostReasonDialog({
  open,
  settings,
  onClose,
  onPick,
}: {
  open: boolean
  settings: LeadSettings
  onClose: () => void
  onPick: (reason: string) => void
}) {
  const reasons = lostReasonOptions(settings)
  const [reason, setReason] = useState(reasons[0] ?? '')
  const value = reasons.includes(reason) ? reason : (reasons[0] ?? '')
  return (
    <Confirm open={open} onClose={onClose} title="Why was this lost?" confirmLabel="Mark lost" danger onConfirm={() => value && onPick(value)}>
      <Field label="Lost reason">
        <SelectInput value={value} onChange={(e) => setReason(e.target.value)} aria-label="Lost reason">
          {reasons.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </SelectInput>
      </Field>
    </Confirm>
  )
}
