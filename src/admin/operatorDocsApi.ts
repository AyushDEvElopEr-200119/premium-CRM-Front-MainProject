import { apiBlob, apiSend } from './authApi'

/** Operator compliance files and contract signing (core API, /operator-documents). */

export type DocKind = 'INSURANCE' | 'LICENCE' | 'CERTIFICATION' | 'CONTRACT'

export type OperatorDoc = {
  id: string
  operatorId: string | null
  kind: DocKind
  name: string
  mimeType: string
  size: number
  sha256: string
  uploadedBy: string
  createdAt: string
  signStatus: 'NONE' | 'SENT' | 'SIGNED'
  signerName: string | null
  signerEmail: string | null
  sentAt: string | null
  sentBy: string | null
  linkExpiresAt: string | null
  signedAt: string | null
  signedName: string | null
  signature: string | null
  signedIp: string | null
  signedVia: 'link' | 'office' | null
}

export const DOC_KIND_LABEL: Record<DocKind, string> = { INSURANCE: 'Insurance', LICENCE: 'Licence', CERTIFICATION: 'Certification', CONTRACT: 'Contract' }

/** What the file picker accepts; the server checks the same list. */
export const DOC_ACCEPT = '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
export const DOC_MAX_BYTES = 10 * 1024 * 1024

const base = '/api/v1/operator-documents'

export function listOperatorDocs(query: { operatorId?: string; ids?: string[] }) {
  const params = new URLSearchParams()
  if (query.operatorId) params.set('operatorId', query.operatorId)
  if (query.ids?.length) params.set('ids', query.ids.join(','))
  return apiSend<OperatorDoc[]>(`${base}?${params.toString()}`)
}

export function uploadOperatorDoc(file: File, kind: DocKind, operatorId?: string) {
  const body = new FormData()
  body.append('file', file)
  body.append('kind', kind)
  if (operatorId) body.append('operatorId', operatorId)
  return apiSend<OperatorDoc>(base, { method: 'POST', body })
}

export const removeOperatorDoc = (id: string) => apiSend<OperatorDoc>(`${base}/${id}`, { method: 'DELETE' })

export const attachOperatorDocs = (ids: string[], operatorId: string) =>
  apiSend<{ attached: number }>(`${base}/attach`, { method: 'POST', body: JSON.stringify({ ids, operatorId }) })

export const sendForSignature = (id: string, signer: { name: string; email: string }) =>
  apiSend<{ document: OperatorDoc; link: string; emailed: boolean }>(`${base}/${id}/send`, { method: 'POST', body: JSON.stringify(signer) })

export const signInOffice = (id: string, input: { name: string; signature: string }) =>
  apiSend<OperatorDoc>(`${base}/${id}/sign`, { method: 'POST', body: JSON.stringify(input) })

/** Opens the file in a new tab (or saves it), fetched with the staff sign-in. */
export async function openOperatorDoc(doc: Pick<OperatorDoc, 'id' | 'name'>, download = false) {
  // Open the tab first, while the click still counts, then point it at the file
  const tab = download ? null : window.open('', '_blank')
  try {
    const url = URL.createObjectURL(await apiBlob(`${base}/${doc.id}/file`))
    if (tab) tab.location.href = url
    else {
      const a = document.createElement('a')
      a.href = url
      a.download = doc.name
      a.click()
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    tab?.close()
    throw error
  }
}

// ---- the public signing page ----

export type PublicContract = {
  name: string
  mimeType: string
  size: number
  sha256: string
  operatorName: string | null
  signerName: string | null
  status: 'NONE' | 'SENT' | 'SIGNED'
  signedAt: string | null
  signedName: string | null
  expiresAt: string | null
}

async function publicCall<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/v1/public/contracts/${path}`, init)
  const body = (await res.json().catch(() => null)) as { data?: T; msg?: string } | null
  if (!res.ok) throw new Error(res.status === 404 ? 'This signing link has been used, replaced or is not valid.' : body?.msg || 'Something went wrong. Try again.')
  return body?.data as T
}

export const publicContract = (token: string) => publicCall<PublicContract>(encodeURIComponent(token))
export const publicContractFile = (token: string) => `/api/v1/public/contracts/${encodeURIComponent(token)}/file`
export const signPublicContract = (token: string, input: { name: string; signature: string }) =>
  publicCall<{ status: string; signedAt: string; signedName: string }>(`${encodeURIComponent(token)}/sign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
