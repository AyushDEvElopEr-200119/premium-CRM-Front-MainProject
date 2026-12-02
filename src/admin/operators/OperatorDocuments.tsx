import { useEffect, useRef, useState } from 'react'
import { Copy, Download, FileText, Mail, PenLine, Trash2, Upload } from 'lucide-react'
import { useAdmin } from '../store'
import { useTheme } from '../../theme/ThemeContext'
import { Button, Chip, Field, Input, Sheet } from '../ui'
import {
  DOC_ACCEPT,
  DOC_KIND_LABEL,
  DOC_MAX_BYTES,
  fileSize,
  listOperatorDocs,
  openOperatorDoc,
  removeOperatorDoc,
  sendForSignature,
  signInOffice,
  uploadOperatorDoc,
  type DocKind,
  type OperatorDoc,
} from '../operatorDocsApi'
import { SignaturePad } from './SignaturePad'

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')

/** The signing state of a contract, as a chip. */
export function SignChip({ doc }: { doc: OperatorDoc }) {
  if (doc.kind !== 'CONTRACT') return null
  if (doc.signStatus === 'SIGNED') return <Chip color="var(--sys-green)">Signed</Chip>
  if (doc.signStatus === 'SENT') return <Chip color="var(--sys-orange)">Awaiting signature</Chip>
  return <Chip color="var(--sys-gray)">Not signed</Chip>
}

/**
 * Files for one compliance item (insurance, licences, certifications, contracts): upload, open,
 * remove, and for a contract, send it for signature or sign it here. `docs` are this item's files.
 */
export function DocumentSlot({
  kind,
  docs,
  operatorId,
  signer,
  onUploaded,
  onChanged,
  onRemoved,
}: {
  kind: DocKind
  docs: OperatorDoc[]
  operatorId?: string
  /** Who signs for the operator, to fill in the send form. */
  signer?: { name: string; email: string }
  onUploaded: (doc: OperatorDoc) => void
  onChanged: (doc: OperatorDoc) => void
  onRemoved: (id: string) => void
}) {
  const { notify, session } = useAdmin()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [send, setSend] = useState<OperatorDoc | null>(null)
  const [sign, setSign] = useState<OperatorDoc | null>(null)
  const [record, setRecord] = useState<OperatorDoc | null>(null)

  async function upload(files: FileList | null) {
    if (!files?.length) return
    if (!session?.apiId) return notify('Sign in to upload files', 'error')
    setBusy(true)
    try {
      for (const file of Array.from(files)) {
        if (file.size > DOC_MAX_BYTES) {
          notify(`${file.name} is over 10 MB`, 'error')
          continue
        }
        onUploaded(await uploadOperatorDoc(file, kind, operatorId))
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'The file couldn’t be uploaded', 'error')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  async function remove(doc: OperatorDoc) {
    if (!window.confirm(`Remove ${doc.name}?`)) return
    try {
      await removeOperatorDoc(doc.id)
      onRemoved(doc.id)
    } catch (e) {
      notify(e instanceof Error ? e.message : 'The file couldn’t be removed', 'error')
    }
  }

  const open = (doc: OperatorDoc, download = false) => void openOperatorDoc(doc, download).catch((e: unknown) => notify(e instanceof Error ? e.message : 'The file couldn’t be opened', 'error'))

  return (
    <div className="grid gap-1.5">
      {docs.map((doc) => (
        <div key={doc.id} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-[var(--tint-1)] px-3 py-2 text-[12.5px] shadow-[inset_0_0_0_1px_var(--hair)]">
          <FileText size={15} className="shrink-0 text-muted" />
          <button type="button" onClick={() => open(doc)} className="min-w-0 flex-1 truncate text-left font-medium hover:underline" title="Open">
            {doc.name}
          </button>
          <span className="text-muted">{fileSize(doc.size)}</span>
          <SignChip doc={doc} />
          {kind === 'CONTRACT' && doc.signStatus === 'SIGNED' && (
            <Button variant="plain" className="h-7 px-2.5 text-[12px]" onClick={() => setRecord(doc)}>
              Signature
            </Button>
          )}
          {kind === 'CONTRACT' && doc.signStatus !== 'SIGNED' && (
            <>
              <Button variant="plain" className="h-7 px-2.5 text-[12px]" onClick={() => setSend(doc)}>
                <Mail size={12} /> {doc.signStatus === 'SENT' ? 'Resend' : 'Send for signature'}
              </Button>
              <Button variant="plain" className="h-7 px-2.5 text-[12px]" onClick={() => setSign(doc)}>
                <PenLine size={12} /> Sign here
              </Button>
            </>
          )}
          <button type="button" aria-label={`Download ${doc.name}`} onClick={() => open(doc, true)} className="grid size-7 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)]">
            <Download size={13} />
          </button>
          {doc.signStatus !== 'SIGNED' && (
            <button type="button" aria-label={`Remove ${doc.name}`} onClick={() => void remove(doc)} className="grid size-7 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
              <Trash2 size={13} />
            </button>
          )}
          {kind === 'CONTRACT' && doc.signStatus === 'SENT' && (
            <span className="basis-full pl-6 text-[11.5px] text-muted">
              Sent to {doc.signerName} ({doc.signerEmail}) {when(doc.sentAt)}
            </span>
          )}
          {kind === 'CONTRACT' && doc.signStatus === 'SIGNED' && (
            <span className="basis-full pl-6 text-[11.5px] text-muted">
              Signed by {doc.signedName} {when(doc.signedAt)} {doc.signedVia === 'link' ? 'from the emailed link' : 'in the office'}
            </span>
          )}
        </div>
      ))}
      <div>
        <input ref={input} type="file" accept={DOC_ACCEPT} multiple hidden onChange={(e) => void upload(e.target.files)} />
        <Button variant="plain" className="h-8 px-3 text-[12.5px]" disabled={busy} onClick={() => input.current?.click()}>
          <Upload size={13} /> {busy ? 'Uploading…' : kind === 'CONTRACT' ? 'Upload contract' : `Upload ${DOC_KIND_LABEL[kind].toLowerCase()} file`}
        </Button>
        <span className="ml-2 text-[11.5px] text-muted">PDF, Word or image, up to 10 MB</span>
      </div>
      {send && <SendSheet doc={send} signer={signer} onClose={() => setSend(null)} onSent={onChanged} />}
      {sign && <SignSheet doc={sign} onClose={() => setSign(null)} onSigned={onChanged} />}
      {record && <SignatureRecord doc={record} onClose={() => setRecord(null)} />}
    </div>
  )
}

function SendSheet({ doc, signer, onClose, onSent }: { doc: OperatorDoc; signer?: { name: string; email: string }; onClose: () => void; onSent: (doc: OperatorDoc) => void }) {
  const { notify } = useAdmin()
  const [name, setName] = useState(doc.signerName ?? signer?.name ?? '')
  const [email, setEmail] = useState(doc.signerEmail ?? signer?.email ?? '')
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState<{ url: string; emailed: boolean } | null>(null)
  const valid = name.trim().length >= 2 && /^\S+@\S+\.\S+$/.test(email.trim())

  async function go() {
    if (!valid || busy) return
    setBusy(true)
    try {
      const sent = await sendForSignature(doc.id, { name: name.trim(), email: email.trim() })
      onSent(sent.document)
      setLink({ url: sent.link, emailed: sent.emailed })
      notify(sent.emailed ? `Sent to ${email.trim()}` : 'The email couldn’t be sent. Copy the link instead.', sent.emailed ? undefined : 'error')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Couldn’t send it', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Send for signature"
      sub={doc.name}
      footer={
        <>
          <Button variant="plain" className="ml-auto" onClick={onClose}>{link ? 'Done' : 'Cancel'}</Button>
          {!link && <Button disabled={!valid || busy} onClick={() => void go()}>{busy ? 'Sending…' : 'Send'}</Button>}
        </>
      }
    >
      <div className="grid gap-3">
        <Field label="Name of the person who signs">
          <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!!link} />
        </Field>
        <Field label="Their email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!link} />
        </Field>
        <p className="text-[12.5px] text-muted">
          They get an email with a link to read the contract and sign it with their name and a drawn signature. The link works for 14 days and once only. Sending again replaces the earlier link.
        </p>
        {link && (
          <div className="grid gap-1.5 rounded-[14px] bg-[var(--tint-1)] p-3 text-[12.5px] shadow-[inset_0_0_0_1px_var(--hair)]">
            <span className="font-medium">{link.emailed ? 'Email sent. The signing link, if you want to share it another way:' : 'The email didn’t go out. Share this link with them:'}</span>
            <span className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-mono text-[11.5px]">{link.url}</span>
              <Button variant="plain" className="h-7 px-2.5 text-[12px]" onClick={() => void navigator.clipboard?.writeText(link.url).then(() => notify('Link copied'))}>
                <Copy size={12} /> Copy
              </Button>
            </span>
          </div>
        )}
      </div>
    </Sheet>
  )
}

function SignSheet({ doc, onClose, onSigned }: { doc: OperatorDoc; onClose: () => void; onSigned: (doc: OperatorDoc) => void }) {
  const { notify } = useAdmin()
  const { theme } = useTheme()
  const [name, setName] = useState(doc.signerName ?? '')
  const [signature, setSignature] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const dark = theme === 'dark'
  const ready = name.trim().length >= 2 && !!signature && agree

  async function go() {
    if (!ready || busy) return
    if (signature.length > 90_000) return notify('That signature is too detailed. Clear it and sign again a little smaller.', 'error')
    setBusy(true)
    try {
      onSigned(await signInOffice(doc.id, { name: name.trim(), signature }))
      notify('Contract signed')
      onClose()
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Couldn’t sign it', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Sign the contract"
      sub={`${doc.name} · with the signer here`}
      width={560}
      footer={
        <>
          <Button variant="plain" className="ml-auto" onClick={onClose}>Cancel</Button>
          <Button disabled={!ready || busy} onClick={() => void go()}>{busy ? 'Signing…' : 'Sign contract'}</Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Button variant="plain" className="justify-self-start" onClick={() => void openOperatorDoc(doc).catch(() => notify('The file couldn’t be opened', 'error'))}>
          <FileText size={14} /> Read the contract
        </Button>
        <Field label="Full name of the person signing">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Signature">
          <SignaturePad onChange={setSignature} dark={dark} />
        </Field>
        <label className="flex items-start gap-2 text-[12.5px]">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
          <span>I have read this contract and agree to its terms on behalf of the operator.</span>
        </label>
        <p className="text-[11.5px] text-muted">The name, signature, time, IP address and a fingerprint of this exact file are kept as the record.</p>
      </div>
    </Sheet>
  )
}

function SignatureRecord({ doc, onClose }: { doc: OperatorDoc; onClose: () => void }) {
  return (
    <Sheet open onClose={onClose} title="Signature record" sub={doc.name} footer={<Button variant="plain" className="ml-auto" onClick={onClose}>Close</Button>}>
      <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-2 text-[12.5px]">
        <dt className="text-muted">Signed by</dt>
        <dd className="font-medium">{doc.signedName}</dd>
        <dt className="text-muted">Signed</dt>
        <dd>{when(doc.signedAt)}</dd>
        <dt className="text-muted">How</dt>
        <dd>{doc.signedVia === 'link' ? `From the link emailed to ${doc.signerEmail}` : 'On a staff screen, in the office'}</dd>
        <dt className="text-muted">IP address</dt>
        <dd className="font-mono">{doc.signedIp || '—'}</dd>
        <dt className="text-muted">File fingerprint</dt>
        <dd className="break-all font-mono text-[11px]">SHA-256 {doc.sha256}</dd>
        <dt className="text-muted">Signature</dt>
        <dd>{doc.signature && <img src={doc.signature} alt={`Signature of ${doc.signedName}`} className="max-h-[110px] rounded-[10px] bg-white p-2 ring-1 ring-[var(--hair)]" />}</dd>
      </dl>
    </Sheet>
  )
}

/** Every compliance file of a saved operator, grouped by item. Shown when an operator is opened. */
export function OperatorDocumentsPanel({ operatorId, signer }: { operatorId: string; signer?: { name: string; email: string } }) {
  const { session } = useAdmin()
  const [docs, setDocs] = useState<OperatorDoc[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!session?.apiId || !operatorId) return
    let live = true
    listOperatorDocs({ operatorId })
      .then((rows) => live && setDocs(rows))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Documents couldn’t be loaded'))
    return () => {
      live = false
    }
  }, [operatorId, session?.apiId])

  const upsert = (doc: OperatorDoc) => setDocs((all) => [...(all ?? []).filter((d) => d.id !== doc.id), doc])
  const drop = (id: string) => setDocs((all) => (all ?? []).filter((d) => d.id !== id))

  return (
    <div className="grid gap-3 rounded-[16px] bg-[var(--tint-1)] p-3 shadow-[inset_0_0_0_1px_var(--hair)]">
      <p className="text-[13px] font-semibold">Compliance documents</p>
      {error && <p className="text-[12px] text-[var(--sys-red)]">{error}</p>}
      {!docs && !error && <p className="text-[12px] text-muted">Loading…</p>}
      {docs &&
        (['CONTRACT', 'INSURANCE', 'LICENCE', 'CERTIFICATION'] as DocKind[]).map((kind) => (
          <div key={kind} className="grid gap-1.5">
            <span className="text-[12px] font-medium text-muted">{kind === 'CONTRACT' ? 'Contracts' : kind === 'LICENCE' ? 'Licences' : kind === 'CERTIFICATION' ? 'Certifications' : 'Insurance'}</span>
            <DocumentSlot kind={kind} docs={docs.filter((d) => d.kind === kind)} operatorId={operatorId} signer={signer} onUploaded={upsert} onChanged={upsert} onRemoved={drop} />
          </div>
        ))}
    </div>
  )
}
