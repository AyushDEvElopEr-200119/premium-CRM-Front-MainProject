import { useEffect, useState } from 'react'
import { CheckCircle2, Download, FileText, ShieldCheck } from 'lucide-react'
import { useTheme } from '../../theme/ThemeContext'
import { fileSize, publicContract, publicContractFile, signPublicContract, type PublicContract } from '../operatorDocsApi'
import { SignaturePad } from './SignaturePad'

/** The token in a signing link: #/sign/<token>. */
export function signToken(hash = window.location.hash): string | null {
  const m = /^#\/sign\/([A-Za-z0-9_-]{20,64})$/.exec(hash.split('?')[0])
  return m ? m[1] : null
}

/**
 * The page an operator opens from the signing email. No sign-in: the link is the key and works once.
 * They read the contract, type their name, draw their signature and agree.
 */
export default function ContractSignPage({ token }: { token: string }) {
  const { theme } = useTheme()
  const [doc, setDoc] = useState<PublicContract | null>(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [signature, setSignature] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ signedAt: string; signedName: string } | null>(null)

  useEffect(() => {
    document.title = 'Sign the contract'
    publicContract(token)
      .then((d) => {
        setDoc(d)
        setName(d.signerName ?? '')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'This link is not valid.'))
  }, [token])

  const ready = name.trim().length >= 2 && !!signature && agree
  const fileUrl = publicContractFile(token)
  const isPdf = doc?.mimeType === 'application/pdf'
  const isImage = doc?.mimeType.startsWith('image/')

  async function sign() {
    if (!ready || busy) return
    if (signature.length > 90_000) return setError('That signature is too detailed. Clear it and sign again a little smaller.')
    setBusy(true)
    setError('')
    try {
      const signed = await signPublicContract(token, { name: name.trim(), signature })
      setDone({ signedAt: signed.signedAt, signedName: signed.signedName })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The contract couldn’t be signed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-[var(--bg,#f5f5f7)] px-4 py-8 text-ink sm:py-12">
      <div className="mx-auto grid w-full max-w-[860px] gap-5">
        <header className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-[14px] bg-[var(--sys-blue)] text-white">
            <FileText size={20} />
          </span>
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.01em]">Contract for signature</h1>
            {doc && <p className="text-[13px] text-muted">{doc.operatorName ? `For ${doc.operatorName}` : doc.name}</p>}
          </div>
        </header>

        {!doc && !error && <p className="text-[14px] text-muted">Loading the contract…</p>}

        {!doc && error && (
          <section className="rounded-[20px] bg-[var(--raised,#fff)] p-6 shadow-[0_0_0_1px_var(--hair)]">
            <p className="text-[15px] font-semibold">This link can’t be used</p>
            <p className="mt-1 text-[13.5px] text-muted">{error} If you still need to sign, ask your contact for a new link.</p>
          </section>
        )}

        {done && (
          <section className="grid justify-items-center gap-2 rounded-[20px] bg-[var(--raised,#fff)] p-8 text-center shadow-[0_0_0_1px_var(--hair)]">
            <CheckCircle2 size={40} className="text-[var(--sys-green)]" />
            <p className="text-[18px] font-semibold">Thank you, the contract is signed</p>
            <p className="text-[13.5px] text-muted">
              Signed by {done.signedName} on {new Date(done.signedAt).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}. You can close this page.
            </p>
          </section>
        )}

        {doc && !done && (
          <>
            <section className="overflow-hidden rounded-[20px] bg-[var(--raised,#fff)] shadow-[0_0_0_1px_var(--hair)]">
              <div className="flex flex-wrap items-center gap-2 border-b border-[var(--hair)] px-4 py-3 text-[13px]">
                <span className="min-w-0 flex-1 truncate font-medium">{doc.name}</span>
                <span className="text-muted">{fileSize(doc.size)}</span>
                <a href={fileUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--tint-2)] px-3 text-[12.5px] font-medium">
                  <Download size={13} /> Open
                </a>
              </div>
              {isPdf && <iframe title={doc.name} src={fileUrl} className="block h-[60vh] min-h-[360px] w-full bg-white" />}
              {isImage && <img src={fileUrl} alt={doc.name} className="block max-h-[70vh] w-full object-contain bg-white" />}
              {!isPdf && !isImage && <p className="px-4 py-6 text-[13.5px] text-muted">Open the document to read it before signing.</p>}
            </section>

            <section className="grid gap-4 rounded-[20px] bg-[var(--raised,#fff)] p-5 shadow-[0_0_0_1px_var(--hair)]">
              <label className="grid gap-1.5">
                <span className="text-[13px] font-medium">Your full name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  className="h-11 rounded-[12px] bg-[var(--tint-1)] px-3 text-[15px] outline-none shadow-[inset_0_0_0_1px_var(--hair)] focus:shadow-[inset_0_0_0_2px_var(--sys-blue)]"
                />
              </label>
              <div className="grid gap-1.5">
                <span className="text-[13px] font-medium">Your signature</span>
                <SignaturePad onChange={setSignature} dark={theme === 'dark'} />
              </div>
              <label className="flex items-start gap-2 text-[13.5px]">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 size-4" />
                <span>I have read this contract and agree to its terms{doc.operatorName ? ` on behalf of ${doc.operatorName}` : ''}.</span>
              </label>
              {error && <p className="text-[13px] text-[var(--sys-red)]">{error}</p>}
              <button
                type="button"
                disabled={!ready || busy}
                onClick={() => void sign()}
                className="h-12 rounded-full bg-[var(--sys-blue)] text-[15px] font-semibold text-white disabled:opacity-40"
              >
                {busy ? 'Signing…' : 'Sign contract'}
              </button>
              <p className="flex items-start gap-1.5 text-[12px] text-muted">
                <ShieldCheck size={14} className="mt-px shrink-0" />
                Signing records your name, your signature, the time, your IP address and a fingerprint of this exact document. This link works once.
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
