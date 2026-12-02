import { useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { requestStatus } from './authApi'
import { clearReauth, freshReauth, reauthenticate } from './governanceApi'
import { Button, Field, Input, Sheet, TextArea } from './ui'

export type ReauthRequest = {
  title: string
  /** What will happen, in plain words (Part 38.72). */
  impact: string[]
  /** Who and what the action is about: account, brand, market… */
  context?: { label: string; value: string }[]
  confirmLabel: string
  danger?: boolean
  /** Runs with the reason and a fresh re-confirmation token. Throw to keep the sheet open with the error. */
  run: (reason: string, token: string) => Promise<void>
}

/**
 * Privileged actions (Part 38.14): states the impact, asks for a reason, and asks for the
 * password unless it was confirmed in the last few minutes. Stands in for MFA for now.
 */
export default function ReauthSheet({ request, onClose }: { request: ReauthRequest | null; onClose: () => void }) {
  return request ? <ReauthForm key={request.title} request={request} onClose={onClose} /> : <Sheet open={false} onClose={onClose} title="">{null}</Sheet>
}

function ReauthForm({ request, onClose }: { request: ReauthRequest; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [password, setPassword] = useState('')
  const [needPassword, setNeedPassword] = useState(() => !freshReauth())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const reasonOk = reason.trim().length >= 3

  async function submit() {
    if (!reasonOk || busy) return
    if (needPassword && !password) {
      setError('Enter your password to confirm')
      return
    }
    setBusy(true)
    setError('')
    try {
      const token = needPassword ? await reauthenticate(password) : (freshReauth() ?? (await reauthenticate(password)))
      await request.run(reason.trim(), token)
      onClose()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'That didn’t work'
      // An expired or wrong confirmation: ask for the password again
      if (/password/i.test(message) || (requestStatus(err) === 422 && /confirm/i.test(message))) {
        clearReauth()
        setNeedPassword(true)
        setPassword('')
      }
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={request.title}
      sub="This is a privileged action. It is recorded in the audit log with your reason."
      onSubmit={() => void submit()}
      footer={
        <>
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant={request.danger ? 'danger' : 'primary'} disabled={!reasonOk || busy || (needPassword && !password)}>
            {busy ? 'Working…' : request.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {request.context?.length ? (
          <dl className="grid grid-cols-2 gap-2">
            {request.context.map((item) => (
              <div key={item.label} className="rounded-[14px] bg-[var(--tint-1)] px-3 py-2 shadow-[inset_0_0_0_1px_var(--hair)]">
                <dt className="text-[11px] font-medium uppercase tracking-[0.05em] text-muted">{item.label}</dt>
                <dd className="mt-0.5 truncate text-[13px] font-semibold">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="rounded-[16px] bg-[color-mix(in_srgb,var(--sys-orange)_10%,transparent)] p-3.5 ring-1 ring-inset ring-[color-mix(in_srgb,var(--sys-orange)_30%,transparent)]">
          <p className="flex items-center gap-2 text-[13px] font-semibold">
            <ShieldAlert size={16} className="text-[var(--sys-orange)]" /> Impact
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13px] text-muted">
            {request.impact.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <Field label="Reason" hint="Required. Saved with the audit record." error={reason && !reasonOk ? 'At least 3 characters' : undefined}>
          <TextArea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this change needed?" />
        </Field>
        {needPassword ? (
          <Field label="Your password" hint="Confirms it’s you. Not asked again for a few minutes.">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        ) : (
          <p className="text-[12.5px] text-muted">Password confirmed in the last few minutes.</p>
        )}
        {error && <p className="text-[13px] text-[var(--sys-red)]">{error}</p>}
      </div>
    </Sheet>
  )
}
