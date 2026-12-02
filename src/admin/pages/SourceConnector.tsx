import { useEffect, useState } from 'react'
import { Briefcase, Camera, Globe, KeyRound, Link2, Mail, Megaphone, MessageCircle, Share2, Webhook } from 'lucide-react'
import { cn } from '../../components/ui'
import { SOURCE_CONNECTORS, connectorLinkError, type SourceConnectorId } from '../leads'
import type { Rec } from '../types'
import { Button, Field, Input, Sheet, Switch } from '../ui'

const ICONS: Record<SourceConnectorId, typeof Globe> = {
  website: Globe,
  gmail: Mail,
  'google-ads': Megaphone,
  facebook: Share2,
  instagram: Camera,
  whatsapp: MessageCircle,
  linkedin: Briefcase,
  webhook: Webhook,
  custom: KeyRound,
}

/** Connection details for one lead source: a channel, its link, and an API key. */
export function SourceConnector({
  source,
  onClose,
  onSave,
}: {
  source: Rec | null
  onClose: () => void
  onSave: (row: Rec, message: string) => void
}) {
  const [provider, setProvider] = useState('')
  const [link, setLink] = useState('')
  const [account, setAccount] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [removeKey, setRemoveKey] = useState(false)
  const [on, setOn] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!source) return
    setProvider(String(source.connector ?? ''))
    setLink(String(source.connectorLink ?? ''))
    setAccount(String(source.connectorAccount ?? ''))
    setApiKey('')
    setRemoveKey(false)
    setOn(!!source.connectorOn)
    setError('')
  }, [source])

  const chosen = SOURCE_CONNECTORS.find((item) => item.id === provider)
  const keySaved = !!source?.connectorKeySet && !removeKey && !apiKey.trim()

  function save(clear = false) {
    if (!source) return
    if (clear) {
      onSave({ ...source, connector: '', connectorLink: '', connectorAccount: '', connectorOn: false, connectorKey: '' }, 'Connection removed')
      onClose()
      return
    }
    if (!chosen) {
      setError('Choose where this source connects.')
      return
    }
    const linkIssue = connectorLinkError(link)
    if (linkIssue) {
      setError(linkIssue)
      return
    }
    const hasKey = apiKey.trim().length > 0 || (!!source.connectorKeySet && !removeKey)
    if (on && !link.trim() && !hasKey) {
      setError('Add a link or an API key before turning the connection on.')
      return
    }
    const next: Rec = {
      ...source,
      connector: chosen.id,
      connectorLink: link.trim(),
      connectorAccount: account.trim().slice(0, 160),
      connectorOn: on,
    }
    if (removeKey) next.connectorKey = ''
    else if (apiKey.trim()) next.connectorKey = apiKey.trim()
    onSave(next, on ? `${chosen.label} connected` : 'Connection saved')
    onClose()
  }

  return (
    <Sheet
      open={!!source}
      onClose={onClose}
      title={source ? `Connect ${String(source.name)}` : 'Connect source'}
      sub={source ? `${String(source.channel || 'Source')} · the key stays on this source and is not shown again` : undefined}
      width={640}
      onSubmit={() => save(false)}
      footer={
        <>
          {!!source?.connector && (
            <Button variant="danger" className="px-3" onClick={() => save(true)}>
              Disconnect
            </Button>
          )}
          <Button variant="plain" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save connection</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[12.5px] font-medium text-ink/80">Connect with</p>
          <div role="radiogroup" aria-label="Connect with" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SOURCE_CONNECTORS.map((item) => {
              const Icon = ICONS[item.id]
              const selected = provider === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setProvider(item.id)
                    setError('')
                  }}
                  className={cn(
                    'rounded-[14px] px-3 py-2.5 text-left ring-1 transition-colors',
                    selected ? 'bg-[var(--tint-2)] ring-[var(--sys-blue)]' : 'bg-[var(--raised)] ring-[var(--hair)] hover:bg-[var(--tint-1)]',
                  )}
                >
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <Icon size={14} className={selected ? 'text-[var(--sys-blue)]' : 'text-muted'} />
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] text-muted">{item.detail}</span>
                </button>
              )
            })}
          </div>
        </div>

        {chosen && (
          <>
            <Field label={chosen.link} hint="The page, form, inbox, or webhook this source uses." error={error === connectorLinkError(link) ? error : false}>
              <Input
                type="url"
                value={link}
                placeholder="https://"
                autoComplete="off"
                aria-label={chosen.link}
                onChange={(e) => {
                  setLink(e.target.value)
                  setError('')
                }}
              />
            </Field>
            <Field label={chosen.account}>
              <Input
                value={account}
                placeholder={chosen.account}
                aria-label={chosen.account}
                maxLength={160}
                autoComplete="off"
                onChange={(e) => setAccount(e.target.value)}
              />
            </Field>
            <Field label="API key" hint={keySaved ? 'A key is already saved. Type a new one only to replace it.' : 'Optional. Leave this blank if the link is enough.'}>
              <Input
                type="password"
                value={apiKey}
                placeholder={keySaved ? 'Key saved' : 'Paste the API key'}
                aria-label="API key"
                autoComplete="new-password"
                maxLength={2000}
                onChange={(e) => {
                  setApiKey(e.target.value)
                  setRemoveKey(false)
                  setError('')
                }}
              />
            </Field>
            {!!source?.connectorKeySet && !apiKey.trim() && (
              <button
                type="button"
                className="w-fit text-[12.5px] font-semibold text-[var(--sys-red)]"
                onClick={() => setRemoveKey((value) => !value)}
              >
                {removeKey ? 'Keep the saved key' : 'Remove saved key'}
              </button>
            )}
            <Switch checked={on} onChange={setOn} label={on ? 'Connection on' : 'Connection off'} hint="Leads from this source keep using the link and key while it is on." />
          </>
        )}

        {error && error !== connectorLinkError(link) && <p className="text-[12.5px] text-[var(--sys-red)]">{error}</p>}
        {!chosen && <p className="flex items-center gap-1.5 text-[12.5px] text-muted"><Link2 size={14} /> Pick Gmail, a social page, a webhook, or any other API.</p>}
      </div>
    </Sheet>
  )
}
