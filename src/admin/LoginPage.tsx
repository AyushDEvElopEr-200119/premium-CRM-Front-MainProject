import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Eye, EyeOff, MapPin } from 'lucide-react'
import { ThemeToggle } from '../components/ui'
import { spring } from '../lib/motion'
import { requestCode, requestWait, resendStaffCode, type StaffCode } from './authApi'
import { useAdmin } from './store'
import { Button, Field, Input } from './ui'

/** Sign-in for the Premium Transfers admin, on the same ambient glass as the app. */
export default function LoginPage() {
  const { actions } = useAdmin()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [forgot, setForgot] = useState(false)
  const [shake, setShake] = useState(0)
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<StaffCode | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!identifier.trim() || !password) {
      setError('Enter your username or email, and your password')
      setShake((n) => n + 1)
      return
    }
    setBusy(true)
    setError(null)
    const err = await actions.login(identifier, password)
    if (err && typeof err !== 'string') {
      setBusy(false)
      setPassword('')
      setStep(err)
    } else if (err) {
      setBusy(false)
      setError(err)
      setShake((n) => n + 1)
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center bg-bg px-4 py-10 text-ink">
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden opacity-[var(--ambient-opacity)]">
        <div className="absolute -left-40 -top-40 size-[640px] rounded-full bg-[var(--sys-blue)]/25 blur-[140px]" />
        <div className="absolute right-[-10%] top-[20%] size-[560px] rounded-full bg-[var(--sys-purple)]/20 blur-[140px]" />
        <div className="absolute bottom-[-20%] left-[30%] size-[600px] rounded-full bg-[var(--sys-orange)]/12 blur-[160px]" />
      </div>
      <ThemeToggle className="!fixed right-4 top-4 !bg-[var(--tint-2)] !shadow-none" />

      <div className="relative w-full max-w-[400px]">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-[18px] bg-gradient-to-b from-[#f2c76b] to-[#c9932c] text-white shadow-[0_12px_28px_-12px_#c9932c]">
            <MapPin size={26} strokeWidth={2.2} />
          </span>
          <div>
            <p className="display text-[26px] font-bold">Premium Transfers</p>
            <p className="caption text-[13px] font-medium text-muted">Admin</p>
          </div>
        </div>

        {step ? (
          <CodeForm
            step={step}
            onBack={(message) => {
              setStep(null)
              setError(message ?? null)
            }}
          />
        ) : <motion.form
          key={shake}
          onSubmit={submit}
          noValidate
          animate={shake ? { x: [0, -10, 9, -6, 4, 0] } : undefined}
          transition={{ duration: 0.4 }}
          className="glass rounded-[26px] p-6"
        >
          <h1 className="text-[18px] font-semibold">Welcome back</h1>
          <p className="mt-0.5 text-[13px] text-muted">Sign in with your admin username or email.</p>

          <div className="mt-5 flex flex-col gap-3.5">
            <Field label="Username or email">
              <Input autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Username or email" invalid={!!error} />
            </Field>
            <Field label="Password">
              <span className="relative block">
                <Input type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" invalid={!!error} className="pr-10" />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1.5 grid size-7 place-items-center rounded-full text-muted hover:text-ink">
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </span>
            </Field>
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="min-h-[18px] text-[var(--sys-red)]" role="alert">
                {error}
              </span>
              <button type="button" onClick={() => setForgot((f) => !f)} className="font-medium text-[var(--sys-blue-ink)] hover:underline">
                Forgot password?
              </button>
            </div>
            <AnimatePresence initial={false}>
              {forgot && (
                <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden text-[12.5px] text-muted">
                  Ask a Super admin to reset it on the sign-in service.
                </motion.p>
              )}
            </AnimatePresence>
            <Button type="submit" className="mt-1 h-10 w-full" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </div>
        </motion.form>}

        <p className="mt-6 text-center text-[12px] text-muted">© {new Date().getFullYear()} Premium Transfers</p>
      </div>
    </div>
  )
}

const RESEND_SECONDS = 30

/** The emailed code, after the right password. */
function CodeForm({ step, onBack }: { step: StaffCode; onBack: (message?: string) => void }) {
  const { actions } = useAdmin()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [pause, setPause] = useState(0)
  const [resendIn, setResendIn] = useState(RESEND_SECONDS)

  useEffect(() => {
    if (pause <= 0 && resendIn <= 0) return
    const timer = setTimeout(() => {
      setPause((n) => Math.max(0, n - 1))
      setResendIn((n) => Math.max(0, n - 1))
    }, 1000)
    return () => clearTimeout(timer)
  }, [pause, resendIn])

  function failed(e: unknown, fallback: string) {
    const message = e instanceof Error ? e.message : fallback
    // Too late, or the account changed: the password is asked again
    if (requestCode(e) === 'SIGN_IN_EXPIRED') return onBack(message)
    setError(message)
  }

  async function verify(value: string) {
    if (busy || pause > 0) return
    if (!/^\d{6}$/.test(value)) return setError('Enter the 6-digit code from your email')
    setBusy(true)
    setError('')
    setNote('')
    try {
      await actions.loginCode(step.challenge, value)
    } catch (e) {
      setBusy(false)
      if (requestCode(e) === 'INVALID_OTP') setCode('')
      setPause(requestWait(e))
      failed(e, 'The code could not be checked')
    }
  }

  async function resend() {
    setBusy(true)
    setError('')
    setNote('')
    try {
      await resendStaffCode(step.challenge)
      setCode('')
      setNote('A new code is on its way. Only the newest one works.')
      setResendIn(RESEND_SECONDS)
    } catch (e) {
      setResendIn(requestWait(e))
      failed(e, 'A new code could not be sent')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void verify(code)
      }}
      className="glass rounded-[26px] p-6"
    >
      <button type="button" onClick={() => onBack()} disabled={busy} className="mb-3 flex items-center gap-1.5 text-[12.5px] font-medium text-muted hover:text-ink">
        <ArrowLeft size={14} /> Back
      </button>
      <h1 className="text-[18px] font-semibold">Check your email</h1>
      <p className="mt-0.5 text-[13px] text-muted">We sent a 6-digit code to {step.sentTo}. It works for {Math.max(1, Math.round(step.expiresIn / 60))} minutes.</p>
      <div className="mt-5 flex flex-col gap-3.5">
        <Field label="Sign-in code">
          <Input
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            invalid={!!error}
            placeholder="123456"
            className="text-center text-[18px] tracking-[0.3em]"
            onChange={(e) => {
              const value = e.target.value.replace(/\D/g, '').slice(0, 6)
              setCode(value)
              if (pause <= 0) setError('')
              if (value.length === 6) void verify(value)
            }}
          />
        </Field>
        <p className="min-h-[18px] text-[12.5px] text-[var(--sys-red)]" role="alert">{error}</p>
        <Button type="submit" className="h-10 w-full" disabled={busy || pause > 0}>
          {busy ? 'Checking…' : pause > 0 ? `Try again in ${pause}s` : 'Sign in'}
        </Button>
        <p className="text-center text-[12.5px] text-muted">
          Didn’t get it? Check spam, or{' '}
          {resendIn > 0 ? <span>resend in {resendIn}s</span> : <button type="button" onClick={() => void resend()} disabled={busy} className="font-medium text-[var(--sys-blue-ink)] hover:underline">send a new code</button>}
        </p>
        {note && <p role="status" className="text-center text-[12.5px] text-muted">{note}</p>}
      </div>
    </form>
  )
}
