import { useEffect, useMemo, useRef, useState } from 'react'
import { Building2, CalendarClock, Coins, Construction, CreditCard, Globe, HandHeart, Hash, KeyRound, Languages, Mail, MailCheck, Map, MapPin, MessageCircle, MessageSquare, Smartphone, Moon, Percent, Phone, Plus, PoundSterling, RefreshCw, RotateCcw, Sparkles, Timer, Trash2, Type, type LucideIcon } from 'lucide-react'
import { FieldRows, type FieldDef } from '../engine/ResourcePage'
import { BRAND_LABEL, brandFormKey, fillTranslations, importExchangeRates, searchMapPlaces, sendTestMessage, suggestMapPlaces, testMail, type PlaceSuggestion } from '../cmsApi'
import { makeSeed } from '../seed'
import { useAdmin } from '../store'
import type { Brand, Rec, SiteSettings, Val } from '../types'
import { Button, Confirm, Group, Input, Row, RowIcon, SaveBar, SelectInput, Tabs, Toggle } from '../ui'
import { MessageLog } from './MessageLog'
import { MailPanel, MapsPanel, MessagingPanel, PaymentsPanel } from './channels'
import { MAIL_TEMPLATE_FORM, readTemplates, templatesForm, templatesIssue, type MailTemplate } from './mailTemplates'
import { LanguageImport } from './LanguageImport'
import {
  CURRENCY_FORM,
  HOST,
  LANGUAGE_FORM,
  MAIL_FORM,
  MAINTENANCE_FORM,
  MAP_FORM,
  MAP_PLACES,
  PAYMENT_FORM,
  SITE_FORM,
  SMS_FORM,
  WHATSAPP_FORM,
  messagingForm,
  messagingIssue,
  readMessaging,
  type MessagingConnection,
  conversion,
  currencyForm,
  currencyIssue,
  domainMaintenance,
  domainOfBrand,
  languageForm,
  languageIssue,
  mailForm,
  mailIssue,
  maintenanceForm,
  maintenanceIssue,
  mapForm,
  mapIssue,
  normalizeHost,
  paymentForm,
  paymentIssue,
  rateFromConversion,
  readCurrencies,
  rememberRate,
  useSavedRate,
  readLanguages,
  readMail,
  readMaintenance,
  readMaps,
  readPayments,
  readSiteSettings,
  siteForm,
  type CurrencyBook,
  type DomainMaintenance,
  type Gateway,
  type LanguageBook,
  type MaintenanceSettings,
  type MapConnection,
  type SmtpAccount,
} from './brandConfig'

const siteGroups: { title: string; footer?: string; icon: [LucideIcon, string][]; fields: FieldDef[] }[] = [
  {
    title: 'Company',
    footer: 'Shown on invoices, booking emails and the website footer.',
    icon: [[Building2, 'var(--sys-blue)'], [Mail, 'var(--sys-cyan)'], [Phone, 'var(--sys-green)'], [MapPin, 'var(--sys-red)'], [Hash, 'var(--sys-indigo)'], [Percent, 'var(--sys-orange)']],
    fields: [
      { key: 'company', label: 'Company name', required: true },
      { key: 'supportEmail', label: 'Support email', type: 'email', required: true },
      { key: 'supportPhone', label: 'Support phone', type: 'tel' },
      { key: 'address', label: 'Address', full: true },
      { key: 'refPrefix', label: 'Booking reference prefix', hint: '1–4 capital letters, e.g. PT-10241' },
      { key: 'vat', label: 'VAT', type: 'percent' },
    ],
  },
  {
    title: 'Charges',
    footer: 'Added to quotes and bookings automatically. Amounts stay in this brand’s base currency.',
    icon: [[HandHeart, 'var(--sys-pink)'], [Moon, 'var(--sys-indigo)'], [Timer, 'var(--sys-teal)'], [PoundSterling, 'var(--sys-green)']],
    fields: [
      { key: 'meetGreet', label: 'Meet & greet', type: 'money', hint: 'In the base currency' },
      { key: 'nightSurcharge', label: 'Night surcharge', type: 'percent', hint: 'Pickups 23:00–05:59' },
      { key: 'freeWaiting', label: 'Free waiting (minutes)', type: 'number', hint: 'Airport pickups, from landing' },
      { key: 'waitingPerMin', label: 'Waiting after that, per minute', type: 'money', hint: 'In the base currency' },
    ],
  },
  {
    title: 'Notifications',
    icon: [[MailCheck, 'var(--sys-blue)'], [MessageSquare, 'var(--sys-green)'], [Sparkles, 'var(--sys-purple)']],
    fields: [
      { key: 'emailConfirmations', label: 'Email booking confirmations', type: 'boolean', hint: 'Sent to the passenger on booking and on changes' },
      { key: 'smsDriverAlerts', label: 'SMS job alerts to drivers', type: 'boolean', hint: 'When a job is assigned or changed' },
      { key: 'autoAssign', label: 'Suggest the nearest free driver', type: 'boolean', hint: 'Pre-selects a driver when dispatching' },
    ],
  },
]
const numeric = ['vat', 'meetGreet', 'nightSurcharge', 'freeWaiting', 'waitingPerMin'] as const
type SettingsTab = 'company' | 'domains' | 'currency' | 'languages' | 'mail' | 'whatsapp' | 'sms' | 'maps' | 'payments' | 'maintenance'

const tabLabel: Record<SettingsTab, string> = {
  company: 'Company',
  domains: 'Domains',
  currency: 'Currency',
  languages: 'Languages',
  mail: 'Mail',
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  maps: 'Maps',
  payments: 'Payments',
  maintenance: 'Maintenance',
}

function sectionNote(section: SettingsTab, problems: Partial<Record<SettingsTab, string>>) {
  if (problems[section]) return problems[section]
  const other = (Object.keys(tabLabel) as SettingsTab[]).find((tab) => tab !== section && problems[tab])
  return other ? `Check the ${tabLabel[other]} tab.` : ''
}

function tabIcon(Icon: LucideIcon, mark: boolean) {
  return (
    <span className="relative grid size-4 place-items-center">
      <Icon size={15} strokeWidth={2.1} />
      {mark && <span className="absolute -right-1.5 -top-1 size-1.5 rounded-full bg-[var(--sys-orange)]" />}
    </span>
  )
}

function snapshot(brand: Brand, forms: Record<string, Record<string, Val>>, settings: SiteSettings) {
  return {
    site: readSiteSettings(forms[brandFormKey(SITE_FORM, brand)], settings, brand),
    currencies: readCurrencies(forms[brandFormKey(CURRENCY_FORM, brand)]),
    languages: readLanguages(forms[brandFormKey(LANGUAGE_FORM, brand)]),
    maintenance: readMaintenance(forms[brandFormKey(MAINTENANCE_FORM, brand)]),
    mail: readMail(forms[brandFormKey(MAIL_FORM, brand)]),
    mailTemplates: readTemplates(forms[brandFormKey(MAIL_TEMPLATE_FORM, brand)]),
    maps: readMaps(forms[brandFormKey(MAP_FORM, brand)]),
    payments: readPayments(forms[brandFormKey(PAYMENT_FORM, brand)]),
    whatsapp: readMessaging('whatsapp', forms[brandFormKey(WHATSAPP_FORM, brand)]),
    sms: readMessaging('sms', forms[brandFormKey(SMS_FORM, brand)]),
  }
}

/** System settings for the brand chosen in the toolbar. */
export function BrandSite() {
  const { brand } = useAdmin()
  if (brand === 'all') {
    return (
      <Group title="Brand" footer="Company, domains, currency, language, mail, WhatsApp, SMS, maps, payments and maintenance are kept separately for each brand.">
        <p className="px-4 py-4 text-[13.5px] text-ink">Choose Premium Transfers, AnyCar or PremiumChauffeur in the toolbar.</p>
      </Group>
    )
  }
  return <Editor key={brand} brand={brand} />
}

function Editor({ brand }: { brand: Brand }) {
  const { data, actions, session } = useAdmin()
  const saved = useMemo(() => snapshot(brand, data.forms, data.settings), [brand, data.forms, data.settings])
  const [site, setSite] = useState<SiteSettings>(saved.site)
  const [currencies, setCurrencies] = useState<CurrencyBook>(saved.currencies)
  const [languages, setLanguages] = useState<LanguageBook>(saved.languages)
  const [maintenance, setMaintenance] = useState<MaintenanceSettings>(saved.maintenance)
  const [mail, setMail] = useState<SmtpAccount[]>(saved.mail)
  const [maps, setMaps] = useState<MapConnection[]>(saved.maps)
  const [payments, setPayments] = useState<Gateway[]>(saved.payments)
  const [whatsapp, setWhatsapp] = useState<MessagingConnection[]>(saved.whatsapp)
  const [sms, setSms] = useState<MessagingConnection[]>(saved.sms)
  const [sentMessage, setSentMessage] = useState<{ channel: 'whatsapp' | 'sms' | 'mail'; id: string | null; at: number } | null>(null)
  const [regionDraft, setRegionDraft] = useState<Record<string, string>>({})
  const [placeQuery, setPlaceQuery] = useState('')
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([])
  const [suggesting, setSuggesting] = useState(false)
  const [placeNote, setPlaceNote] = useState('')
  const [searching, setSearching] = useState(false)
  const suggestSeq = useRef(0)
  const [removePlace, setRemovePlace] = useState<Rec | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [section, setSection] = useState<SettingsTab>('company')
  const [amount, setAmount] = useState('100')
  const [from, setFrom] = useState(saved.currencies.base)
  const [to, setTo] = useState(saved.currencies.list.find((item) => item.code !== saved.currencies.base)?.code ?? saved.currencies.base)
  const [phraseKey, setPhraseKey] = useState('')
  const [langCode, setLangCode] = useState('')
  const [langName, setLangName] = useState('')
  const [host, setHost] = useState('')
  const [domainNote, setDomainNote] = useState('')
  const [currencyCode, setCurrencyCode] = useState('')
  const [currencyNote, setCurrencyNote] = useState('')
  const [importing, setImporting] = useState(false)
  const [fileNote, setFileNote] = useState('')
  const [translating, setTranslating] = useState(false)
  const [removeDomain, setRemoveDomain] = useState<Rec | null>(null)
  const [importOpen, setImportOpen] = useState(false)

  const dirty = JSON.stringify({ site, currencies, languages, maintenance, mail, maps, payments, whatsapp, sms }) !== JSON.stringify({ ...saved, mailTemplates: undefined })
  const errors: Record<string, string> = {}
  if (!site.company.trim()) errors.company = 'Required'
  if (!/^\S+@\S+\.\S+$/.test(site.supportEmail)) errors.supportEmail = 'Enter a valid email'
  if (!/^[A-Z]{1,4}$/.test(site.refPrefix)) errors.refPrefix = 'Use 1–4 capital letters'
  for (const key of numeric) if (!(Number(site[key]) >= 0) || String(site[key]) === '') errors[key] = 'Enter 0 or more'
  const companyIssue = Object.keys(errors).length > 0
  const currencyProblem = currencyIssue(currencies)
  const languageProblem = languageIssue(languages)
  const maintenanceProblem = maintenanceIssue(maintenance)
  const mailProblem = mailIssue(mail)
  const mapProblem = mapIssue(maps)
  const paymentProblem = paymentIssue(payments)
  const whatsappProblem = messagingIssue('whatsapp', whatsapp)
  const smsProblem = messagingIssue('sms', sms)
  const bookError = currencyProblem || languageProblem || maintenanceProblem || mailProblem || mapProblem || paymentProblem || whatsappProblem || smsProblem
  const draft = site as unknown as Record<string, Val>
  const setDraft = (next: Record<string, Val>) => setSite({ ...(next as unknown as SiteSettings), refPrefix: String(next.refPrefix ?? '').toUpperCase().slice(0, 4) })

  const domains = (data.records.seoDomains ?? []).filter((row) => row.seoStatus !== 'Archived' && domainOfBrand(row, brand))
  const enabled = currencies.list.filter((item) => item.enabled)
  const converted = conversion(currencies, Number(amount), from, to)
  const proposed = 'result' in converted ? rateFromConversion(currencies, Number(amount), from, to, converted.result) : null
  const activeLangs = languages.list.filter((item) => item.enabled)

  /** Templates are saved at once, apart from the rest of the settings. Returns what is wrong, or ''. */
  function saveTemplates(next: MailTemplate[]): string {
    const problem = templatesIssue(next)
    if (!problem) actions.saveBrandBundle({ [MAIL_TEMPLATE_FORM]: templatesForm(next) }, 'Email templates saved')
    return problem
  }

  function save() {
    actions.saveBrandBundle(
      {
        [SITE_FORM]: siteForm({ ...site, company: site.company.trim(), ...Object.fromEntries(numeric.map((key) => [key, Number(site[key])])) } as SiteSettings),
        [CURRENCY_FORM]: currencyForm(currencies),
        [LANGUAGE_FORM]: languageForm(languages),
        [MAINTENANCE_FORM]: maintenanceForm(maintenance),
        [MAIL_FORM]: mailForm(mail),
        [MAP_FORM]: mapForm(maps),
        [PAYMENT_FORM]: paymentForm(payments),
        [WHATSAPP_FORM]: messagingForm(whatsapp),
        [SMS_FORM]: messagingForm(sms),
      },
      'Settings saved',
    )
  }

  const mapsDirty = JSON.stringify(maps) !== JSON.stringify(saved.maps)
  const places = (data.records[MAP_PLACES] ?? []).filter((row) => row.brand === brand || !row.brand)
  const mapReady = !!session?.apiId && !mapsDirty && maps.some((item) => item.visible && item.apiKey.trim().length >= 10)

  useEffect(() => {
    const query = placeQuery.trim()
    if (!mapReady || query.length < 2) {
      setSuggestions([])
      setSuggesting(false)
      return
    }
    const seq = ++suggestSeq.current
    setSuggesting(true)
    const timer = window.setTimeout(() => {
      void suggestMapPlaces(brand, query)
        .then((result) => {
          if (seq === suggestSeq.current) setSuggestions(result.suggestions)
        })
        .catch((error: unknown) => {
          if (seq !== suggestSeq.current) return
          setSuggestions([])
          setPlaceNote(error instanceof Error ? error.message : 'The map could not search that place.')
        })
        .finally(() => {
          if (seq === suggestSeq.current) setSuggesting(false)
        })
    }, 250)
    return () => {
      window.clearTimeout(timer)
      suggestSeq.current += 1
    }
  }, [placeQuery, brand, mapReady])

  async function searchPlaces(picked?: PlaceSuggestion) {
    const query = (picked?.label || placeQuery).trim()
    if (!mapReady || query.length < 2) {
      setPlaceNote(mapsDirty ? 'Save settings first, so the search uses the map key and area on the server.' : 'Turn on a map, add its key, save, then search at least 2 characters.')
      return
    }
    setSearching(true)
    setPlaceNote('')
    setSuggestions([])
    try {
      const result = await searchMapPlaces(brand, query, picked?.placeId)
      actions.absorbRecords(MAP_PLACES, result.places.map((row) => ({ ...row, brand })))
      setPlaceNote(result.places.length === 1 ? `Saved 1 place from ${result.map.name}.` : `Saved ${result.places.length} places from ${result.map.name}.`)
      setPlaceQuery('')
    } catch (error) {
      setPlaceNote(error instanceof Error ? error.message : 'The map could not search that place.')
    } finally {
      setSearching(false)
    }
  }

  function addCurrency() {
    const code = currencyCode.trim().toUpperCase()
    if (!/^[A-Z]{3}$/.test(code) || currencies.list.some((item) => item.code === code)) return
    setCurrencies({
      ...currencies,
      list: [...currencies.list, { code, name: code, symbol: code, enabled: true }],
      rates: code === currencies.base ? currencies.rates : [...currencies.rates, { code, rate: '', updatedAt: '' }],
    })
    setCurrencyCode('')
  }

  async function importRates() {
    const codes = currencies.list.filter((item) => item.enabled && item.code !== currencies.base).map((item) => item.code)
    if (!session?.apiId) {
      setCurrencyNote('Sign in to import exchange rates.')
      return
    }
    if (!codes.length) {
      setCurrencyNote('Add a currency other than the base first.')
      return
    }
    setImporting(true)
    setCurrencyNote('')
    try {
      const result = await importExchangeRates(brand, { base: currencies.base, codes })
      let next = currencies
      for (const item of result.rates) next = rememberRate(next, item.code, String(item.rate), 'api', item.at)
      setCurrencies(next)
      const imported = result.rates.map((item) => `${item.code} ${item.rate}`).join(', ')
      setCurrencyNote(result.missing.length ? `Imported ${imported}. No published rate for ${result.missing.join(', ')}. Save settings to keep them.` : `Imported ${imported}. Save settings to keep them.`)
    } catch (error) {
      setCurrencyNote(error instanceof Error ? error.message : 'Exchange rates could not be imported.')
    } finally {
      setImporting(false)
    }
  }

  function setBase(code: string) {
    const rates = currencies.rates.filter((item) => item.code !== code)
    if (!rates.some((item) => item.code === currencies.base) && currencies.base !== code) rates.push({ code: currencies.base, rate: '', updatedAt: '' })
    setCurrencies({ ...currencies, base: code, rates })
    setFrom(code)
  }

  function addLanguage() {
    const code = langCode.trim()
    if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(code)) {
      setFileNote('Use a language code like en-GB or fr-FR')
      return
    }
    if (languages.list.some((item) => item.code === code)) return
    setLanguages({ ...languages, list: [...languages.list, { code, name: langName.trim() || code, enabled: true }] })
    setLangCode('')
    setLangName('')
    setFileNote('')
  }

  function addPhrase() {
    const key = phraseKey.trim().slice(0, 80)
    if (!key || languages.phrases[key]) return
    setLanguages({ ...languages, phrases: { ...languages.phrases, [key]: {} } })
    setPhraseKey('')
  }

  function setPhrase(key: string, code: string, value: string) {
    setLanguages({
      ...languages,
      phrases: { ...languages.phrases, [key]: { ...languages.phrases[key], [code]: value } },
      origins: { ...languages.origins, [key]: { ...languages.origins[key], [code]: 'manual' } },
    })
  }

  async function fillGoogle() {
    if (languages.apiKey.trim() !== saved.languages.apiKey.trim()) {
      setFileNote('Save settings first, so Google uses the key stored for this brand.')
      return
    }
    const source = languages.defaultLanguage
    const targets = activeLangs.map((item) => item.code).filter((code) => code !== source)
    const entries = Object.entries(languages.phrases)
      .map(([key, cols]) => ({ key, text: cols[source] ?? '' }))
      .filter((entry) => entry.text && targets.some((code) => !(languages.phrases[entry.key]?.[code] ?? '').trim()))
    if (!entries.length || !targets.length) {
      setFileNote('Add the default-language text first. Google only fills cells that are still empty.')
      return
    }
    setTranslating(true)
    setFileNote('')
    try {
      const result = await fillTranslations(brand, { source, targets, entries })
      setLanguages((current) => {
        const phrases = { ...current.phrases }
        const origins = { ...current.origins }
        for (const item of result.translations) {
          if ((phrases[item.key]?.[item.lang] ?? '').trim()) continue
          phrases[item.key] = { ...phrases[item.key], [item.lang]: item.text }
          origins[item.key] = { ...origins[item.key], [item.lang]: 'google' }
        }
        return { ...current, phrases, origins }
      })
      setFileNote(result.translations.length ? 'Empty cells were filled from Google. Typed text was left as it is.' : 'Google returned no text.')
    } catch (error) {
      setFileNote(error instanceof Error ? error.message : 'Google Translate could not fill those phrases.')
    } finally {
      setTranslating(false)
    }
  }

  function addDomain() {
    const domainName = normalizeHost(host)
    if (!HOST.test(domainName)) {
      setDomainNote('Enter a host like partner.example.com')
      return
    }
    const taken = (data.records.seoDomains ?? []).some((row) => normalizeHost(String(row.domainName ?? '')) === domainName)
    if (taken) {
      setDomainNote('That host is already listed')
      return
    }
    setDomainNote('')
    actions.saveRecord('seoDomains', {
      id: 0,
      domainName,
      canonicalHost: `https://${domainName}`,
      domainType: 'White-label',
      channel: 'B2C',
      tenant: BRAND_LABEL[brand],
      country: 'United Kingdom',
      defaultLanguage: languages.defaultLanguage,
      supportedLanguages: activeLangs.map((item) => item.code).join(', '),
      verification: 'Not verified',
      seoStatus: 'Setup',
      health: 0,
      primary: domains.length === 0,
      maintenance: 'follow',
      brand,
    }, 'Domain added')
    setHost('')
  }

  function commitCanonical(row: Rec, value: string) {
    const trimmed = value.trim()
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    let hostName = ''
    try {
      hostName = new URL(withScheme).hostname.toLowerCase()
    } catch {
      hostName = ''
    }
    if (!withScheme.toLowerCase().startsWith('https://') || !HOST.test(hostName)) {
      setDomainNote('The canonical host has to be an https address')
      return
    }
    const next = `https://${hostName}`
    if (next === String(row.canonicalHost ?? '')) return
    setDomainNote('')
    patchDomain(row, { canonicalHost: next }, 'Canonical host updated')
  }

  function patchDomain(row: Rec, fields: Record<string, Val>, message: string) {
    actions.saveRecord('seoDomains', { ...row, ...fields, brand }, message)
  }

  return (
    <div className="flex flex-col gap-5">
      <Tabs
        id="brand-settings"
        label="System settings section"
        value={section}
        onChange={setSection}
        options={[
          { value: 'company', label: 'Company', icon: tabIcon(Building2, dirty && companyIssue) },
          { value: 'domains', label: 'Domains', icon: tabIcon(Globe, false) },
          { value: 'currency', label: 'Currency', icon: tabIcon(Coins, dirty && !!currencyProblem) },
          { value: 'languages', label: 'Languages', icon: tabIcon(Languages, dirty && !!languageProblem) },
          { value: 'mail', label: 'Mail', icon: tabIcon(Mail, dirty && !!mailProblem) },
          { value: 'whatsapp', label: 'WhatsApp', icon: tabIcon(MessageCircle, dirty && !!whatsappProblem) },
          { value: 'sms', label: 'SMS', icon: tabIcon(Smartphone, dirty && !!smsProblem) },
          { value: 'maps', label: 'Maps', icon: tabIcon(Map, dirty && !!mapProblem) },
          { value: 'payments', label: 'Payments', icon: tabIcon(CreditCard, dirty && !!paymentProblem) },
          { value: 'maintenance', label: 'Maintenance', icon: tabIcon(Construction, dirty && !!maintenanceProblem) },
        ]}
      />
      {section === 'company' && <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
        {[[siteGroups[0]], siteGroups.slice(1)].map((col, c) => (
          <div key={c} className="flex flex-col gap-6">
            {col.map((group) => (
              <Group key={group.title} title={group.title} footer={group.footer}>
                <FieldRows icons={group.icon} fields={group.fields} draft={draft} setDraft={setDraft} errors={dirty ? errors : {}} />
              </Group>
            ))}
            {c === 0 && !session?.apiId && (
              <Group title="Sample data" footer="Resetting restores the original bookings, drivers, customers, payments, pricing and admin users on this browser.">
                <Row label="Reset sample data" icon={<RowIcon icon={RotateCcw} color="var(--sys-red)" />} danger onClick={() => setResetOpen(true)} chevron={false} />
              </Group>
            )}
          </div>
        ))}
      </div>}

      {section === 'domains' && <Group title="Website domains" footer="A white-label site calls this host and receives this brand’s settings, prices display rates, languages and maintenance state. DNS checks stay under SEO → Domains.">
        <div className="flex flex-col">
          {domains.map((row) => (
            <div key={row.id} className="border-t border-[var(--hair)] px-4 py-3 first:border-t-0">
              <div className="flex flex-wrap items-center gap-3">
                <RowIcon icon={Globe} color={row.primary === true ? 'var(--sys-blue)' : 'var(--sys-gray)'} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">{String(row.domainName ?? '')}</span>
                  <span className="block truncate text-[12px] text-muted">{String(row.domainType ?? '')}{row.primary ? ' · Primary' : ''}</span>
                </span>
                <label className="flex items-center gap-2 text-[12.5px] text-muted">
                  Primary
                  <Toggle checked={row.primary === true} label={`Primary domain ${String(row.domainName ?? '')}`} onChange={(on) => {
                    if (!on) {
                      patchDomain(row, { primary: false }, 'Primary domain cleared')
                      return
                    }
                    for (const other of domains) if (other.id !== row.id && other.primary === true) patchDomain(other, { primary: false }, '')
                    patchDomain(row, { primary: true }, 'Primary domain updated')
                  }} />
                </label>
                <SelectInput aria-label={`Maintenance for ${String(row.domainName ?? '')}`} className="h-9 !w-36 text-[13px]" value={domainMaintenance(row.maintenance)} onChange={(event) => patchDomain(row, { maintenance: event.target.value as DomainMaintenance }, 'Domain maintenance updated')}>
                  <option value="follow">Follow brand</option>
                  <option value="on">Maintenance on</option>
                  <option value="off">Maintenance off</option>
                </SelectInput>
                <button type="button" aria-label={`Remove ${String(row.domainName ?? '')}`} onClick={() => setRemoveDomain(row)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-[var(--tint-2)] hover:text-[var(--sys-red)]">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="w-[30px] shrink-0" aria-hidden />
                <Input key={`${row.id}-${String(row.canonicalHost ?? '')}`} aria-label={`Canonical host for ${String(row.domainName ?? '')}`} defaultValue={String(row.canonicalHost ?? '')} onBlur={(event) => commitCanonical(row, event.target.value)} className="h-9 !w-72" />
              </div>
            </div>
          ))}
          {!domains.length && <p className="px-4 py-3 text-[13px] text-muted">No domains for this brand yet.</p>}
          {domainNote && <p className="px-4 pb-2 text-[12.5px] text-[var(--sys-red)]">{domainNote}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--hair)] px-4 py-3">
          <span className="w-[30px] shrink-0" aria-hidden />
          <Input aria-label="Domain name" placeholder="partner.example.com" value={host} onChange={(event) => setHost(event.target.value)} className="h-9 !w-72" />
          <Button variant="plain" onClick={addDomain} disabled={!HOST.test(normalizeHost(host))}><Plus size={15} /> Add domain</Button>
        </div>
      </Group>}

      {section === 'currency' && <Group title="Currency" footer="Rates are how many of that currency you get for 1 of the base currency. Past rates stay in the list so a previous one can be used again. Import fills the current rates from the European Central Bank. Quotes and bookings stay in the base currency.">
        <div className="flex flex-wrap items-end gap-3 px-4 py-3">
          <label className="flex min-w-36 flex-col gap-1 text-[12px] text-muted">
            Base currency
            <SelectInput aria-label="Base currency" value={currencies.base} onChange={(event) => setBase(event.target.value)}>
              {currencies.list.map((item) => <option key={item.code} value={item.code}>{item.code}</option>)}
            </SelectInput>
          </label>
          <Input aria-label="New currency code" placeholder="AED" value={currencyCode} onChange={(event) => setCurrencyCode(event.target.value.toUpperCase())} className="h-9 !w-24" />
          <Button variant="plain" onClick={addCurrency} disabled={!/^[A-Z]{3}$/.test(currencyCode.trim())}><Plus size={15} /> Add currency</Button>
          <Button variant="plain" disabled={!session?.apiId || importing} onClick={() => void importRates()}><RefreshCw size={15} /> {importing ? 'Importing…' : 'Import rates'}</Button>
        </div>
        {currencyNote && <p className="px-4 pb-2 text-[12.5px] text-muted">{currencyNote}</p>}
        {currencies.list.map((item) => {
          const current = currencies.rates.find((row) => row.code === item.code)
          const past = currencies.history.filter((row) => row.code === item.code)
          return (
            <div key={item.code} className="border-t border-[var(--hair)]">
              <div className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <RowIcon icon={item.code === currencies.base ? PoundSterling : Coins} color={item.code === currencies.base ? 'var(--sys-green)' : 'var(--sys-teal)'} />
                <span className="w-12 font-semibold">{item.code}</span>
                <Input aria-label={`${item.code} symbol`} value={item.symbol} onChange={(event) => setCurrencies({ ...currencies, list: currencies.list.map((row) => row.code === item.code ? { ...row, symbol: event.target.value.slice(0, 4) } : row) })} className="h-9 !w-16" />
                <Input aria-label={`${item.code} name`} value={item.name} onChange={(event) => setCurrencies({ ...currencies, list: currencies.list.map((row) => row.code === item.code ? { ...row, name: event.target.value } : row) })} className="h-9 !w-44" />
                <label className="flex items-center gap-2 text-[12.5px] text-muted">
                  Enabled
                  <Toggle checked={item.code === currencies.base || item.enabled} label={`Enable ${item.code}`} onChange={(on) => {
                    if (item.code === currencies.base) return
                    setCurrencies({ ...currencies, list: currencies.list.map((row) => row.code === item.code ? { ...row, enabled: on } : row) })
                  }} />
                </label>
                {item.code !== currencies.base && (
                  <Input aria-label={`Rate for ${item.code}`} inputMode="decimal" value={current?.rate ?? ''} placeholder={`1 ${currencies.base} =`} onChange={(event) => {
                    const rate = event.target.value
                    const rates = currencies.rates.some((row) => row.code === item.code) ? currencies.rates.map((row) => row.code === item.code ? { ...row, rate } : row) : [...currencies.rates, { code: item.code, rate, updatedAt: '' }]
                    setCurrencies({ ...currencies, rates })
                  }} onBlur={(event) => setCurrencies(rememberRate(currencies, item.code, event.target.value, 'manual'))} className="h-9 !w-28" />
                )}
                {item.code !== currencies.base && current?.updatedAt && (
                  <span className="text-[11px] text-muted">Set {new Date(current.updatedAt).toLocaleString()}</span>
                )}
              </div>
              {item.code !== currencies.base && past.length > 0 && (
                <div className="flex flex-wrap gap-1.5 px-4 pb-3 pl-14">
                  {past.map((row, index) => {
                    const inUse = current?.rate === row.rate
                    const parsed = row.at ? new Date(row.at) : null
                    const when = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
                    return (
                      <button key={`${row.at}-${row.source}-${row.rate}-${index}`} type="button" disabled={inUse} onClick={() => setCurrencies(useSavedRate(currencies, item.code, row.rate))} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--tint-2)] px-2.5 text-[12px] font-semibold text-ink disabled:opacity-80">
                        {row.rate}{when ? ` · ${when}` : ''} · {row.source === 'api' ? 'Imported' : 'Saved'} · {inUse ? 'In use' : 'Use'}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
        <div className="flex flex-wrap items-end gap-3 border-t border-[var(--hair)] px-4 py-3">
          <label className="flex w-28 flex-col gap-1 text-[12px] text-muted">
            Amount
            <Input aria-label="Amount to convert" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </label>
          <label className="flex min-w-28 flex-col gap-1 text-[12px] text-muted">
            From
            <SelectInput aria-label="Convert from" value={from} onChange={(event) => setFrom(event.target.value)}>
              {enabled.map((item) => <option key={item.code} value={item.code}>{item.code}</option>)}
            </SelectInput>
          </label>
          <label className="flex min-w-28 flex-col gap-1 text-[12px] text-muted">
            To
            <SelectInput aria-label="Convert to" value={to} onChange={(event) => setTo(event.target.value)}>
              {enabled.map((item) => <option key={item.code} value={item.code}>{item.code}</option>)}
            </SelectInput>
          </label>
          <p className="pb-2 text-[14px] font-semibold tabular-nums">
            {'result' in converted ? `${converted.result.toLocaleString('en-GB', { maximumFractionDigits: 2 })} ${to}` : converted.error}
          </p>
          {'result' in converted && <p className="pb-2 text-[12px] text-muted">1 {from} = {converted.perUnit.toLocaleString('en-GB', { maximumFractionDigits: 6 })} {to} · 1 {to} = {(1 / converted.perUnit).toLocaleString('en-GB', { maximumFractionDigits: 6 })} {from}</p>}
          <Button variant="plain" className="mb-0.5" disabled={!proposed} onClick={() => {
            if (!proposed) return
            setCurrencies(rememberRate(currencies, proposed.code, proposed.rate, 'manual'))
          }}><Sparkles size={15} /> Use this rate</Button>
        </div>
      </Group>}

      {section === 'languages' && <Group title="Languages" footer="Download the sample, map each column to a language, then merge. Google fills only empty cells, and only after this brand’s key is saved. The key is not shown on the website.">
        <Row label="Google Translate key" hint="Save settings before filling empty phrases." icon={<RowIcon icon={KeyRound} color="var(--sys-blue)" />} wide>
          <Input aria-label="Google Translate key" type="password" autoComplete="new-password" value={languages.apiKey} onChange={(event) => setLanguages({ ...languages, apiKey: event.target.value })} className="h-9 !w-72" />
        </Row>
        <div className="flex flex-wrap items-end gap-2 px-4 py-3">
          <label className="flex min-w-40 flex-col gap-1 text-[12px] text-muted">
            Default language
            <SelectInput aria-label="Default language" value={languages.defaultLanguage} onChange={(event) => setLanguages({ ...languages, defaultLanguage: event.target.value })}>
              {activeLangs.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </SelectInput>
          </label>
          <Input aria-label="Language code" placeholder="fr-FR" value={langCode} onChange={(event) => setLangCode(event.target.value)} className="h-9 !w-28" />
          <Input aria-label="Language name" placeholder="French" value={langName} onChange={(event) => setLangName(event.target.value)} className="h-9 !w-40" />
          <Button variant="plain" onClick={addLanguage}><Plus size={15} /> Add language</Button>
          <Button variant="plain" onClick={() => setImportOpen(true)}><Languages size={15} /> Upload</Button>
          <Button variant="plain" disabled={!session?.apiId || translating} onClick={() => void fillGoogle()}><Sparkles size={15} /> {translating ? 'Translating…' : 'Fill empty with Google'}</Button>
        </div>
        {fileNote && <p className="px-4 pb-2 text-[12.5px] text-muted">{fileNote}</p>}
        <div className="border-t border-[var(--hair)]">
          {languages.list.map((item) => (
            <Row key={item.code} label={item.name} hint={item.code} icon={<RowIcon icon={Languages} color={item.enabled ? 'var(--sys-indigo)' : 'var(--sys-gray)'} />} fit>
              <Toggle checked={item.enabled} label={`Enable ${item.code}`} onChange={(on) => setLanguages({ ...languages, list: languages.list.map((row) => row.code === item.code ? { ...row, enabled: on } : row), defaultLanguage: !on && languages.defaultLanguage === item.code ? (languages.list.find((row) => row.code !== item.code && row.enabled)?.code ?? item.code) : languages.defaultLanguage })} />
            </Row>
          ))}
        </div>
        <div className="overflow-x-auto border-t border-[var(--hair)]">
          <table className="w-full text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-[0.04em] text-muted">
              <tr>
                <th className="px-4 py-2 font-semibold">Key</th>
                {activeLangs.map((item) => <th key={item.code} className="px-2 py-2 font-semibold">{item.code}</th>)}
              </tr>
            </thead>
            <tbody>
              {Object.keys(languages.phrases).sort().map((key) => (
                <tr key={key} className="border-t border-[var(--hair)]">
                  <td className="px-4 py-2 font-medium">{key}</td>
                  {activeLangs.map((item) => (
                    <td key={item.code} className="px-2 py-1.5">
                      <Input aria-label={`${key} ${item.code}`} value={languages.phrases[key]?.[item.code] ?? ''} onChange={(event) => setPhrase(key, item.code, event.target.value)} className="h-9" />
                      {languages.origins[key]?.[item.code] === 'google' && <span className="mt-0.5 block text-[10.5px] text-muted">Google</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--hair)] px-4 py-3">
          <Input aria-label="Phrase key" placeholder="home.title" value={phraseKey} onChange={(event) => setPhraseKey(event.target.value)} className="h-9 !w-64" />
          <Button variant="plain" onClick={addPhrase}><Plus size={15} /> Add phrase</Button>
        </div>
      </Group>}

      <LanguageImport open={importOpen} book={languages} onClose={() => setImportOpen(false)} onMerge={(next, note) => { setLanguages(next); setFileNote(note) }} />

      {section === 'mail' && (
        <MailPanel
          brand={brand}
          brandName={site.company || BRAND_LABEL[brand]}
          accounts={mail}
          onChange={setMail}
          templates={saved.mailTemplates}
          onTemplates={saveTemplates}
          dirty={JSON.stringify(mail) !== JSON.stringify(saved.mail)}
          signedIn={!!session?.apiId}
          onTest={async (accountId, to, message, templateId) => {
            const result = await testMail(brand, { accountId, ...(to ? { to } : {}), ...(message ? { message } : {}), ...(templateId ? { templateId } : {}) })
            if (to) setSentMessage({ channel: 'mail', id: null, at: Date.now() })
            return result
          }}
        />
      )}

      {(section === 'whatsapp' || section === 'sms') && (
        <MessagingPanel
          key={section}
          channel={section}
          rows={section === 'whatsapp' ? whatsapp : sms}
          onChange={section === 'whatsapp' ? setWhatsapp : setSms}
          dirty={JSON.stringify(section === 'whatsapp' ? whatsapp : sms) !== JSON.stringify(section === 'whatsapp' ? saved.whatsapp : saved.sms)}
          signedIn={!!session?.apiId}
          onTest={async (to, message) => {
            let result
            try {
              result = await sendTestMessage(brand, section, { to, ...(message ? { message } : {}) })
            } catch (error) {
              // A refused message is in the log too
              setSentMessage({ channel: section, id: null, at: Date.now() })
              throw error
            }
            setSentMessage({ channel: section, id: result.logId, at: Date.now() })
            return `Sent with ${result.connection} (${result.provider}, ${result.mode === 'live' ? 'Live' : 'Test'} mode). Status: ${result.status}${result.messageId ? ` · id ${result.messageId}` : ''}.`
          }}
        />
      )}
      {(section === 'whatsapp' || section === 'sms' || section === 'mail') && session?.apiId && <MessageLog key={`log-${brand}-${section}`} brand={brand} channel={section} sent={sentMessage?.channel === section ? sentMessage : null} />}

      {section === 'maps' && <MapsPanel maps={maps} onChange={setMaps} regionDraft={regionDraft} setRegionDraft={setRegionDraft} places={places} placeQuery={placeQuery} setPlaceQuery={setPlaceQuery} suggestions={suggestions} suggesting={suggesting} onPick={(place) => void searchPlaces(place)} onSearch={() => void searchPlaces()} searching={searching} placeNote={placeNote} hint={!session?.apiId ? 'Sign in to search the map and store places.' : mapsDirty ? 'Save settings before searching. The server uses the saved key and search area.' : ''} onDelete={setRemovePlace} />}

      {section === 'payments' && <PaymentsPanel gateways={payments} onChange={setPayments} />}

      {section === 'maintenance' && <Group title="Maintenance" footer="While this is on, the public pages, blogs, menus and header for this brand respond as unavailable. The admin stays open. A domain can override it.">
        <Row label="Website under maintenance" hint="Visitors see the headline and message. This admin stays open." icon={<RowIcon icon={Construction} color={maintenance.enabled ? 'var(--sys-orange)' : 'var(--sys-gray)'} />} fit>
          <Toggle checked={maintenance.enabled} label="Website under maintenance" onChange={(enabled) => setMaintenance({ ...maintenance, enabled })} />
        </Row>
        <Row label="Headline" icon={<RowIcon icon={Type} color="var(--sys-blue)" />} wide>
          <Input aria-label="Maintenance headline" value={maintenance.headline} onChange={(event) => setMaintenance({ ...maintenance, headline: event.target.value })} />
        </Row>
        <Row label="Message" icon={<RowIcon icon={MessageSquare} color="var(--sys-teal)" />} stack>
          <Input aria-label="Maintenance message" value={maintenance.message} onChange={(event) => setMaintenance({ ...maintenance, message: event.target.value })} />
        </Row>
        <Row label="Back at" hint="Optional. Shown on the notice. It does not turn maintenance off by itself." icon={<RowIcon icon={CalendarClock} color="var(--sys-indigo)" />}>
          <Input aria-label="Maintenance end" type="datetime-local" value={maintenance.until ? maintenance.until.slice(0, 16) : ''} onChange={(event) => setMaintenance({ ...maintenance, until: event.target.value ? new Date(event.target.value).toISOString() : '' })} className="h-9 !w-56" />
        </Row>
      </Group>}

      {(bookError || companyIssue) && dirty && <p className="px-4 text-[13px] text-[var(--sys-red)]">{sectionNote(section, { company: companyIssue ? 'Check the highlighted fields.' : '', currency: currencyProblem, languages: languageProblem, mail: mailProblem, whatsapp: whatsappProblem, sms: smsProblem, maps: mapProblem, payments: paymentProblem, maintenance: maintenanceProblem })}</p>}
      <SaveBar dirty={dirty} saveDisabled={Object.keys(errors).length > 0 || !!bookError} onDiscard={() => { setSite(saved.site); setCurrencies(saved.currencies); setLanguages(saved.languages); setMaintenance(saved.maintenance); setMail(saved.mail); setMaps(saved.maps); setPayments(saved.payments); setWhatsapp(saved.whatsapp); setSms(saved.sms); setFileNote(''); setDomainNote(''); setPlaceNote(''); setCurrencyNote('') }} onSave={save} saveLabel="Save settings" />
      <Confirm open={!!removeDomain} onClose={() => setRemoveDomain(null)} title="Remove this domain?" body="The website on this host will no longer receive this brand’s settings." confirmLabel="Remove" danger onConfirm={() => removeDomain && actions.deleteRecord('seoDomains', Number(removeDomain.id))} />
      <Confirm open={!!removePlace} onClose={() => setRemovePlace(null)} title="Remove this place?" body="The saved address and coordinates are deleted for this brand." confirmLabel="Remove" danger onConfirm={() => removePlace && actions.deleteRecord(MAP_PLACES, Number(removePlace.id))} />
      <Confirm
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset all sample data?"
        body="Every change made in this browser is replaced with the original sample data."
        confirmLabel="Reset"
        danger
        onConfirm={() => {
          actions.resetData()
          if (session?.apiId) {
            setSite(saved.site)
            setCurrencies(saved.currencies)
            setLanguages(saved.languages)
            setMaintenance(saved.maintenance)
            setMail(saved.mail)
            setMaps(saved.maps)
            setPayments(saved.payments)
            setWhatsapp(saved.whatsapp)
            setSms(saved.sms)
            return
          }
          const seed = makeSeed()
          const next = snapshot(brand, seed.forms, seed.settings)
          setSite(next.site)
          setCurrencies(next.currencies)
          setLanguages(next.languages)
          setMaintenance(next.maintenance)
          setMail(next.mail)
          setMaps(next.maps)
          setPayments(next.payments)
          setWhatsapp(next.whatsapp)
          setSms(next.sms)
        }}
      />
    </div>
  )
}
