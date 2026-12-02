import { parseCsv } from '../leadImport'
import type { Brand, Rec, SiteSettings, Val } from '../types'

export const SITE_FORM = 'siteSettings'
export const CURRENCY_FORM = 'currencies'
export const LANGUAGE_FORM = 'languages'
export const MAINTENANCE_FORM = 'maintenance'

const BRAND_COPY: Record<Brand, { company: string; refPrefix: string }> = {
  pt: { company: 'Premium Transfers', refPrefix: 'PT' },
  ac: { company: 'AnyCar', refPrefix: 'AC' },
  pc: { company: 'PremiumChauffeur', refPrefix: 'PC' },
}

export type CurrencyRow = { code: string; name: string; symbol: string; enabled: boolean }
export type RateRow = { code: string; rate: string; updatedAt: string }
export type RateSource = 'manual' | 'api'
export type RateHistory = { code: string; rate: string; at: string; source: RateSource }
export type CurrencyBook = { base: string; list: CurrencyRow[]; rates: RateRow[]; history: RateHistory[] }

export type LanguageRow = { code: string; name: string; enabled: boolean }
export type LanguageBook = {
  defaultLanguage: string
  apiKey: string
  list: LanguageRow[]
  phrases: Record<string, Record<string, string>>
  origins: Record<string, Record<string, 'google' | 'manual'>>
}

/** Phrase key, then one column per language. Column names can be mapped on upload. */
export const LANGUAGE_SAMPLE: string[][] = [
  ['key', 'en-GB', 'fr-FR'],
  ['home.title', 'Home', 'Accueil'],
  ['booking.book', 'Book now', 'Réserver'],
]

export type MaintenanceSettings = { enabled: boolean; headline: string; message: string; until: string }
export type DomainMaintenance = 'follow' | 'on' | 'off'

const CODE = /^[A-Z]{3}$/
const LANG = /^[a-z]{2}(-[A-Z]{2})?$/
export const HOST = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/

export function brandCopy(brand: Brand) {
  return BRAND_COPY[brand]
}

function textOf(raw: Record<string, Val> | undefined, key: string) {
  const value = raw?.[key]
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : ''
}

function jsonValue(raw: Record<string, Val> | undefined, key: string): unknown {
  const value = raw?.[key]
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as unknown
    } catch {
      return undefined
    }
  }
  return value ?? undefined
}

export function readSiteSettings(raw: Record<string, Val> | undefined, fallback: SiteSettings, brand: Brand): SiteSettings {
  const copy = BRAND_COPY[brand]
  if (!raw || !Object.keys(raw).length) return brand === 'pt' ? fallback : { ...fallback, ...copy }
  const num = (key: keyof SiteSettings, fb: number) => {
    const value = raw[key]
    const n = typeof value === 'number' ? value : Number(value)
    return Number.isFinite(n) ? n : fb
  }
  const flag = (key: keyof SiteSettings, fb: boolean) => (typeof raw[key] === 'boolean' ? raw[key] : fb)
  const prefix = (typeof raw.refPrefix === 'string' ? raw.refPrefix : copy.refPrefix).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)
  return {
    company: textOf(raw, 'company').trim() || copy.company,
    supportEmail: textOf(raw, 'supportEmail').trim() || fallback.supportEmail,
    supportPhone: textOf(raw, 'supportPhone'),
    address: textOf(raw, 'address'),
    vat: num('vat', fallback.vat),
    meetGreet: num('meetGreet', fallback.meetGreet),
    nightSurcharge: num('nightSurcharge', fallback.nightSurcharge),
    freeWaiting: num('freeWaiting', fallback.freeWaiting),
    waitingPerMin: num('waitingPerMin', fallback.waitingPerMin),
    refPrefix: /^[A-Z]{1,4}$/.test(prefix) ? prefix : copy.refPrefix,
    emailConfirmations: flag('emailConfirmations', fallback.emailConfirmations),
    smsDriverAlerts: flag('smsDriverAlerts', fallback.smsDriverAlerts),
    autoAssign: flag('autoAssign', fallback.autoAssign),
  }
}

export function siteForm(settings: SiteSettings): Record<string, Val> {
  return { ...settings }
}

export function defaultCurrencies(): CurrencyBook {
  return {
    base: 'GBP',
    list: [
      { code: 'GBP', name: 'Pound sterling', symbol: '£', enabled: true },
      { code: 'EUR', name: 'Euro', symbol: '€', enabled: true },
      { code: 'USD', name: 'US dollar', symbol: '$', enabled: true },
    ],
    rates: [
      { code: 'EUR', rate: '1.17', updatedAt: '' },
      { code: 'USD', rate: '1.27', updatedAt: '' },
    ],
    history: [],
  }
}

export function readCurrencies(raw: Record<string, Val> | undefined): CurrencyBook {
  const fallback = defaultCurrencies()
  if (!raw) return { ...fallback, history: seedRateHistory(fallback) }
  const base = textOf(raw, 'base').toUpperCase()
  const listRaw = jsonValue(raw, 'list')
  const ratesRaw = jsonValue(raw, 'rates')
  const list: CurrencyRow[] = []
  const seen = new Set<string>()
  if (Array.isArray(listRaw)) {
    for (const item of listRaw) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const code = String(row.code ?? '').toUpperCase()
      if (!CODE.test(code) || seen.has(code)) continue
      seen.add(code)
      list.push({ code, name: String(row.name ?? code).slice(0, 40), symbol: String(row.symbol ?? code).slice(0, 4), enabled: row.enabled !== false })
    }
  }
  const rates: RateRow[] = []
  const rated = new Set<string>()
  if (Array.isArray(ratesRaw)) {
    for (const item of ratesRaw) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const code = String(row.code ?? '').toUpperCase()
      if (!CODE.test(code) || rated.has(code)) continue
      rated.add(code)
      rates.push({ code, rate: String(row.rate ?? ''), updatedAt: String(row.updatedAt ?? '') })
    }
  }
  const history: RateHistory[] = []
  const historyRaw = jsonValue(raw, 'history')
  if (Array.isArray(historyRaw)) {
    const counted = new Map<string, number>()
    for (const item of historyRaw) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const code = String(row.code ?? '').toUpperCase()
      const rate = String(row.rate ?? '')
      const used = counted.get(code) ?? 0
      if (!CODE.test(code) || !(Number(rate) > 0) || Number(rate) > 1_000_000 || used >= 12) continue
      counted.set(code, used + 1)
      history.push({ code, rate, at: String(row.at ?? '').slice(0, 40), source: row.source === 'api' ? 'api' : 'manual' })
    }
  }
  const book = { base: CODE.test(base) ? base : fallback.base, list: list.length ? list : fallback.list, rates, history }
  return { ...book, history: seedRateHistory(book) }
}

export function currencyForm(book: CurrencyBook): Record<string, Val> {
  return { base: book.base, list: JSON.stringify(book.list), rates: JSON.stringify(book.rates), history: JSON.stringify(book.history) }
}

const HISTORY_KEEP = 12

function rateValue(rate: string) {
  const amount = Number(rate)
  if (!(amount > 0) || amount > 1_000_000) return ''
  return String(Math.round(amount * 1_000_000) / 1_000_000)
}

/** A currency with a current rate but no history yet still shows that rate as saved. */
function seedRateHistory(book: CurrencyBook): RateHistory[] {
  const history = [...book.history]
  for (const row of book.rates) {
    const rate = rateValue(row.rate)
    if (!rate || row.code === book.base || history.some((item) => item.code === row.code)) continue
    history.push({ code: row.code, rate, at: row.updatedAt, source: 'manual' })
  }
  return history
}

function writeRate(book: CurrencyBook, code: string, rate: string, at: string): RateRow[] {
  return book.rates.some((row) => row.code === code)
    ? book.rates.map((row) => (row.code === code ? { ...row, rate, updatedAt: at } : row))
    : [...book.rates, { code, rate, updatedAt: at }]
}

/** Puts a rate in the book and keeps it in the past list, newest first. The same rate on the same day is not stored twice. */
export function rememberRate(book: CurrencyBook, code: string, rate: string, source: RateSource, at = new Date().toISOString()): CurrencyBook {
  const value = rateValue(rate)
  const name = code.toUpperCase()
  if (!CODE.test(name) || name === book.base || !value) return book
  const current = book.rates.find((row) => row.code === name)
  if (current && rateValue(current.rate) === value && book.history.some((item) => item.code === name && item.rate === value)) return book
  const day = at.slice(0, 10)
  const already = book.history.some((item) => item.code === name && item.rate === value && item.source === source && item.at.slice(0, 10) === day)
  const history = already ? book.history : [{ code: name, rate: value, at, source }, ...book.history]
  const counted = new Map<string, number>()
  return {
    ...book,
    rates: writeRate(book, name, value, at),
    history: history.filter((item) => {
      const used = counted.get(item.code) ?? 0
      if (used >= HISTORY_KEEP) return false
      counted.set(item.code, used + 1)
      return true
    }),
  }
}

/** Uses a rate that is already in the past list, without adding another copy. */
export function useSavedRate(book: CurrencyBook, code: string, rate: string): CurrencyBook {
  const value = rateValue(rate)
  const name = code.toUpperCase()
  if (!value || !book.history.some((item) => item.code === name && item.rate === value)) return book
  return { ...book, rates: writeRate(book, name, value, new Date().toISOString()) }
}

export function defaultLanguages(): LanguageBook {
  return {
    defaultLanguage: 'en-GB',
    apiKey: '',
    list: [{ code: 'en-GB', name: 'English (UK)', enabled: true }],
    phrases: { 'home.title': { 'en-GB': 'Home' }, 'booking.book': { 'en-GB': 'Book now' } },
    origins: {},
  }
}

export function readLanguages(raw: Record<string, Val> | undefined): LanguageBook {
  const fallback = defaultLanguages()
  if (!raw) return fallback
  const listRaw = jsonValue(raw, 'list')
  const list: LanguageRow[] = []
  const seen = new Set<string>()
  if (Array.isArray(listRaw)) {
    for (const item of listRaw) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const code = String(row.code ?? '')
      if (!LANG.test(code) || seen.has(code)) continue
      seen.add(code)
      list.push({ code, name: String(row.name ?? code).slice(0, 40), enabled: row.enabled !== false })
    }
  }
  const phrases: LanguageBook['phrases'] = {}
  const phraseRaw = jsonValue(raw, 'phrases')
  if (phraseRaw && typeof phraseRaw === 'object' && !Array.isArray(phraseRaw)) {
    for (const [key, value] of Object.entries(phraseRaw as Record<string, unknown>)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const cols: Record<string, string> = {}
      for (const [code, text] of Object.entries(value as Record<string, unknown>)) {
        if (LANG.test(code) && typeof text === 'string' && text.trim()) cols[code] = text.trim().slice(0, 500)
      }
      const name = key.trim().slice(0, 80)
      if (name) phrases[name] = cols
    }
  }
  const origins: LanguageBook['origins'] = {}
  const originRaw = jsonValue(raw, 'origins')
  if (originRaw && typeof originRaw === 'object' && !Array.isArray(originRaw)) {
    for (const [key, value] of Object.entries(originRaw as Record<string, unknown>)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const cols: Record<string, 'google' | 'manual'> = {}
      for (const [code, source] of Object.entries(value as Record<string, unknown>)) {
        if (LANG.test(code) && (source === 'google' || source === 'manual')) cols[code] = source
      }
      if (Object.keys(cols).length) origins[key] = cols
    }
  }
  const languages = list.length ? list : fallback.list
  const requested = textOf(raw, 'defaultLanguage')
  const defaultLanguage = languages.some((item) => item.code === requested && item.enabled) ? requested : (languages.find((item) => item.enabled)?.code ?? 'en-GB')
  const storedPhrases = phraseRaw && typeof phraseRaw === 'object' && !Array.isArray(phraseRaw)
  return { defaultLanguage, apiKey: textOf(raw, 'apiKey').slice(0, 200), list: languages, phrases: storedPhrases ? phrases : fallback.phrases, origins }
}

export function languageForm(book: LanguageBook): Record<string, Val> {
  return {
    defaultLanguage: book.defaultLanguage,
    apiKey: book.apiKey.trim(),
    list: JSON.stringify(book.list),
    phrases: JSON.stringify(book.phrases),
    origins: JSON.stringify(book.origins),
  }
}

export function defaultMaintenance(): MaintenanceSettings {
  return { enabled: false, headline: "We'll be back soon", message: 'This website is under maintenance. Please check back shortly.', until: '' }
}

export function readMaintenance(raw: Record<string, Val> | undefined): MaintenanceSettings {
  const fallback = defaultMaintenance()
  if (!raw) return fallback
  return {
    enabled: raw.enabled === true,
    headline: textOf(raw, 'headline').slice(0, 120) || fallback.headline,
    message: textOf(raw, 'message').slice(0, 500) || fallback.message,
    until: textOf(raw, 'until').slice(0, 40),
  }
}

export function maintenanceForm(settings: MaintenanceSettings): Record<string, Val> {
  return { ...settings }
}

/** How many of `to` one unit of `from` is worth, using the base currency as the bridge. */
export function conversion(book: CurrencyBook, amount: number, from: string, to: string): { result: number; perUnit: number } | { error: string } {
  if (!(amount >= 0) || !Number.isFinite(amount)) return { error: 'Enter an amount of 0 or more' }
  const perBase = (code: string) => {
    if (code === book.base) return 1
    const rate = Number(book.rates.find((item) => item.code === code)?.rate)
    return rate > 0 ? rate : null
  }
  const fromRate = perBase(from)
  const toRate = perBase(to)
  if (fromRate == null || toRate == null) return { error: 'Add a rate for that currency first' }
  const perUnit = toRate / fromRate
  return { result: Math.round(amount * perUnit * 100) / 100, perUnit }
}

/** The rate to store: how many of the other currency equal 1 base. */
export function rateFromConversion(book: CurrencyBook, amount: number, from: string, to: string, result: number): { code: string; rate: string } | null {
  if (!(amount > 0) || !(result > 0)) return null
  if (from === book.base && to !== book.base) return { code: to, rate: String(Math.round((result / amount) * 1_000_000) / 1_000_000) }
  if (to === book.base && from !== book.base) return { code: from, rate: String(Math.round((amount / result) * 1_000_000) / 1_000_000) }
  return null
}

export function currencyIssue(book: CurrencyBook): string {
  if (!CODE.test(book.base)) return 'Base currency is a 3-letter code, such as GBP'
  if (!book.list.some((item) => item.code === book.base)) return 'Add the base currency to the list'
  for (const item of book.list) {
    if (!item.enabled || item.code === book.base) continue
    const rate = Number(book.rates.find((row) => row.code === item.code)?.rate)
    if (!(rate > 0)) return `Add how many ${item.code} equal 1 ${book.base}`
  }
  return ''
}

export function languageIssue(book: LanguageBook): string {
  if (!book.list.some((item) => item.code === book.defaultLanguage && item.enabled)) return 'The default language has to be enabled'
  if (Object.keys(book.phrases).some((key) => !key.trim())) return 'Every phrase needs a key'
  if (book.apiKey.trim() && book.apiKey.trim().length < 10) return 'The Google Translate key is too short'
  return ''
}

export function maintenanceIssue(settings: MaintenanceSettings): string {
  if (!settings.enabled) return ''
  if (settings.headline.trim().length < 2) return 'Add a maintenance headline'
  if (settings.message.trim().length < 2) return 'Add a maintenance message'
  return ''
}

function rememberLanguage(book: LanguageBook, code: string, name?: string) {
  if (book.list.some((item) => item.code === code)) return
  const label = name && name !== code ? name.trim().slice(0, 40) : code
  book.list.push({ code, name: label || code, enabled: true })
}

export function guessLanguageMapping(headers: string[], book: LanguageBook): string[] {
  const used = new Set<string>()
  return headers.map((header) => {
    const name = header.trim()
    const lower = name.toLowerCase()
    let field = ''
    if (lower === 'key' || lower === 'phrase' || lower === 'id') field = 'key'
    else if (LANG.test(name)) field = name
    else field = book.list.find((item) => item.name.toLowerCase() === lower || item.code.toLowerCase() === lower)?.code ?? ''
    if (!field || used.has(field)) return ''
    used.add(field)
    return field
  })
}

/** Merges a mapped sheet. A column can be the phrase key or a language such as fr-FR. Empty cells are left alone. */
export function applyLanguageMapping(book: LanguageBook, headers: string[], rows: string[][], mapping: string[]): { book: LanguageBook; error: string; count: number } {
  const keyAt = mapping.indexOf('key')
  if (keyAt < 0) return { book, error: 'Map one column to the phrase key', count: 0 }
  const languages = mapping.filter((field) => LANG.test(field))
  if (!languages.length) return { book, error: 'Map at least one column to a language', count: 0 }
  const next: LanguageBook = { apiKey: book.apiKey, defaultLanguage: book.defaultLanguage, list: book.list.map((item) => ({ ...item })), phrases: structuredClone(book.phrases), origins: structuredClone(book.origins) }
  let count = 0
  for (const row of rows) {
    const key = (row[keyAt] ?? '').trim().slice(0, 80)
    if (!key) continue
    mapping.forEach((field, index) => {
      if (!LANG.test(field)) return
      const phrase = (row[index] ?? '').trim().slice(0, 500)
      if (!phrase) return
      rememberLanguage(next, field, headers[index])
      next.phrases[key] = { ...next.phrases[key], [field]: phrase }
      next.origins[key] = { ...next.origins[key], [field]: 'manual' }
      count += 1
    })
  }
  return count ? { book: next, error: '', count } : { book, error: 'That file has no phrases', count: 0 }
}

/** Merges a JSON `{ "fr-FR": { "home.title": "…" } }` file or a CSV (key, then one column per language). */
export function mergeLanguageFile(book: LanguageBook, filename: string, text: string): { book: LanguageBook; error: string } {
  const next: LanguageBook = { apiKey: book.apiKey, defaultLanguage: book.defaultLanguage, list: book.list.map((item) => ({ ...item })), phrases: structuredClone(book.phrases), origins: structuredClone(book.origins) }
  const trimmed = text.replace(/^\uFEFF/, '').trim()
  if (!trimmed) return { book, error: 'That file is empty' }
  if (filename.toLowerCase().endsWith('.json') || trimmed.startsWith('{')) {
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed) as unknown
    } catch {
      return { book, error: 'That JSON could not be read' }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { book, error: 'Use a JSON object of language codes' }
    let wrote = 0
    for (const [code, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!LANG.test(code) || !value || typeof value !== 'object' || Array.isArray(value)) continue
      rememberLanguage(next, code)
      for (const [key, line] of Object.entries(value as Record<string, unknown>)) {
        const name = key.trim().slice(0, 80)
        const phrase = typeof line === 'string' ? line.trim().slice(0, 500) : ''
        if (!name || !phrase) continue
        next.phrases[name] = { ...next.phrases[name], [code]: phrase }
        next.origins[name] = { ...next.origins[name], [code]: 'manual' }
        wrote += 1
      }
    }
    return wrote ? { book: next, error: '' } : { book, error: 'No phrases were found. Use { "fr-FR": { "home.title": "Accueil" } }' }
  }
  const sheet = parseCsv(trimmed)
  if (!sheet || sheet.headers.length < 2) return { book, error: 'The CSV needs a key column and at least one language column' }
  const languages = sheet.headers.slice(1).map((header) => header.trim())
  if (languages.some((code) => !LANG.test(code))) return { book, error: 'Language columns should look like en-GB or fr-FR' }
  languages.forEach((code) => rememberLanguage(next, code))
  let wrote = 0
  for (const row of sheet.rows) {
    const key = (row[0] ?? '').trim().slice(0, 80)
    if (!key) continue
    languages.forEach((code, index) => {
      const phrase = (row[index + 1] ?? '').trim().slice(0, 500)
      if (!phrase) return
      next.phrases[key] = { ...next.phrases[key], [code]: phrase }
      next.origins[key] = { ...next.origins[key], [code]: 'manual' }
      wrote += 1
    })
  }
  return wrote ? { book: next, error: '' } : { book, error: 'That CSV has no phrases' }
}

export function normalizeHost(raw: string) {
  return raw.trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split('/')[0]?.replace(/:\d+$/, '') ?? ''
}

export function domainOfBrand(row: Rec, brand: Brand) {
  if (row.brand === brand) return true
  if (row.brand === 'pt' || row.brand === 'ac' || row.brand === 'pc') return false
  const tenant = String(row.tenant ?? '').toLowerCase()
  if (brand === 'ac') return tenant.includes('anycar')
  if (brand === 'pc') return tenant.includes('chauffeur')
  return tenant.includes('premium transfer')
}

export function domainMaintenance(value: Val | undefined): DomainMaintenance {
  return value === 'on' || value === 'off' ? value : 'follow'
}

export const MAIL_FORM = 'mail'
export const MAP_FORM = 'maps'
export const PAYMENT_FORM = 'payments'
export const MAP_PLACES = 'mapPlaces'

const ROW_ID = /^[a-zA-Z0-9_-]{4,40}$/
const EMAIL = /^\S+@\S+\.\S+$/
export const COUNTRY = /^[A-Z]{2}$/

export type SmtpSecurity = 'starttls' | 'ssl' | 'none'
export type SmtpAccount = {
  id: string
  name: string
  host: string
  port: string
  security: SmtpSecurity
  username: string
  password: string
  fromName: string
  fromEmail: string
  enabled: boolean
}

export type MapScope = 'all' | 'countries' | 'cities'
export type MapConnection = {
  id: string
  name: string
  provider: 'google'
  apiKey: string
  visible: boolean
  scope: MapScope
  regions: string[]
}

export type GatewayProvider = 'stripe' | 'paypal' | 'square' | 'worldpay' | 'cash' | 'bank'
export type Gateway = {
  id: string
  provider: GatewayProvider
  name: string
  enabled: boolean
  timing: 'before' | 'after'
  feeKind: 'percent' | 'fixed'
  fee: string
  publicKey: string
  secretKey: string
}

export const GATEWAY_LABEL: Record<GatewayProvider, string> = {
  stripe: 'Stripe',
  paypal: 'PayPal',
  square: 'Square',
  worldpay: 'Worldpay',
  cash: 'Cash',
  bank: 'Bank transfer',
}

export function settingId() {
  return Math.random().toString(36).slice(2, 10)
}

function rowsOf(raw: Record<string, Val> | undefined, key: string): unknown[] {
  const value = jsonValue(raw, key)
  return Array.isArray(value) ? value : []
}

function rowId(value: unknown) {
  const id = typeof value === 'string' ? value : ''
  return ROW_ID.test(id) ? id : ''
}

export function readMail(raw: Record<string, Val> | undefined): SmtpAccount[] {
  const accounts: SmtpAccount[] = []
  const seen = new Set<string>()
  for (const item of rowsOf(raw, 'accounts')) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const id = rowId(row.id)
    if (!id || seen.has(id)) continue
    seen.add(id)
    const security: SmtpSecurity = row.security === 'ssl' || row.security === 'none' ? row.security : 'starttls'
    accounts.push({
      id,
      name: String(row.name ?? '').slice(0, 60),
      host: String(row.host ?? '').slice(0, 200),
      port: String(row.port ?? '587').slice(0, 5),
      security,
      username: String(row.username ?? '').slice(0, 200),
      password: String(row.password ?? '').slice(0, 200),
      fromName: String(row.fromName ?? '').slice(0, 80),
      fromEmail: String(row.fromEmail ?? '').slice(0, 200),
      enabled: row.enabled === true,
    })
  }
  return accounts
}

export function mailForm(accounts: SmtpAccount[]): Record<string, Val> {
  return { accounts: JSON.stringify(accounts) }
}

export function mailIssue(accounts: SmtpAccount[]): string {
  if (accounts.length > 10) return 'You can keep up to 10 mail accounts'
  const seen = new Set<string>()
  for (const account of accounts) {
    const name = account.name.trim()
    if (name.length < 2) return 'Name each mail account'
    const key = name.toLowerCase()
    if (seen.has(key)) return 'Mail account names have to be different'
    seen.add(key)
    if (!account.host.trim()) return `Enter the mail server for ${name}`
    const port = Number(account.port)
    if (!Number.isInteger(port) || port < 1 || port > 65535) return 'Enter a port from 1 to 65535'
    if (!EMAIL.test(account.fromEmail.trim())) return `Enter the From email for ${name}`
    if (account.enabled && account.password.trim().length < 4) return `Add the password before turning ${name} on`
  }
  return ''
}

export function blankMail(): SmtpAccount {
  return { id: settingId(), name: '', host: '', port: '587', security: 'starttls', username: '', password: '', fromName: '', fromEmail: '', enabled: false }
}

export function readMaps(raw: Record<string, Val> | undefined): MapConnection[] {
  const maps: MapConnection[] = []
  const seen = new Set<string>()
  let visibleTaken = false
  for (const item of rowsOf(raw, 'maps')) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const id = rowId(row.id)
    if (!id || seen.has(id)) continue
    seen.add(id)
    const scope: MapScope = row.scope === 'countries' || row.scope === 'cities' ? row.scope : 'all'
    const regions = Array.isArray(row.regions) ? row.regions.map((region) => String(region).trim().slice(0, 40)).filter(Boolean).slice(0, 20) : []
    const visible = row.visible === true && !visibleTaken
    if (visible) visibleTaken = true
    maps.push({
      id,
      name: String(row.name ?? '').slice(0, 60),
      provider: 'google',
      apiKey: String(row.apiKey ?? '').slice(0, 200),
      visible,
      scope,
      regions: scope === 'countries' ? regions.map((region) => region.toUpperCase()) : regions,
    })
  }
  return maps
}

export function mapForm(maps: MapConnection[]): Record<string, Val> {
  return { maps: JSON.stringify(maps) }
}

export function mapIssue(maps: MapConnection[]): string {
  if (maps.length > 5) return 'You can keep up to 5 maps'
  const seen = new Set<string>()
  for (const map of maps) {
    const name = map.name.trim()
    if (name.length < 2) return 'Name each map'
    const key = name.toLowerCase()
    if (seen.has(key)) return 'Map names have to be different'
    seen.add(key)
    if (map.visible && map.apiKey.trim().length < 10) return `Add the key for ${name}`
    if (map.scope === 'countries') {
      if (!map.regions.length) return `Add a country for ${name}, or choose all locations`
      if (map.regions.some((code) => !COUNTRY.test(code))) return 'Country codes are two letters, such as GB'
    }
    if (map.scope === 'cities' && !map.regions.length) return `Add a city for ${name}, or choose all locations`
  }
  return ''
}

export function blankMap(): MapConnection {
  return { id: settingId(), name: 'Google', provider: 'google', apiKey: '', visible: false, scope: 'all', regions: [] }
}

export function readPayments(raw: Record<string, Val> | undefined): Gateway[] {
  const gateways: Gateway[] = []
  const seen = new Set<string>()
  for (const item of rowsOf(raw, 'gateways')) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const id = rowId(row.id)
    const provider = String(row.provider ?? '') as GatewayProvider
    if (!id || seen.has(id) || !(provider in GATEWAY_LABEL)) continue
    seen.add(id)
    gateways.push({
      id,
      provider,
      name: String(row.name ?? '').slice(0, 60),
      enabled: row.enabled === true,
      timing: row.timing === 'after' ? 'after' : 'before',
      feeKind: row.feeKind === 'fixed' ? 'fixed' : 'percent',
      fee: String(row.fee ?? '0').slice(0, 12),
      publicKey: String(row.publicKey ?? '').slice(0, 200),
      secretKey: String(row.secretKey ?? '').slice(0, 200),
    })
  }
  return gateways
}

export function paymentForm(gateways: Gateway[]): Record<string, Val> {
  return { gateways: JSON.stringify(gateways) }
}

export function paymentIssue(gateways: Gateway[]): string {
  if (gateways.length > 8) return 'You can keep up to 8 payment gateways'
  const seen = new Set<string>()
  for (const gateway of gateways) {
    const name = gateway.name.trim()
    if (name.length < 2) return 'Name each payment gateway'
    const key = name.toLowerCase()
    if (seen.has(key)) return 'Payment gateway names have to be different'
    seen.add(key)
    const fee = Number(gateway.fee)
    if (gateway.fee.trim() === '' || !(fee >= 0)) return `Convenience fee for ${name} is 0 or more`
    if (gateway.feeKind === 'percent' && fee > 100) return `The percentage fee for ${name} can’t be more than 100`
    const needsSecret = gateway.provider !== 'cash' && gateway.provider !== 'bank'
    if (gateway.enabled && needsSecret && gateway.secretKey.trim().length < 8) return `Add the secret key before turning ${name} on`
  }
  return ''
}

export function blankGateway(provider: GatewayProvider = 'stripe'): Gateway {
  return { id: settingId(), provider, name: GATEWAY_LABEL[provider], enabled: false, timing: 'before', feeKind: 'percent', fee: '0', publicKey: '', secretKey: '' }
}

/* ------------------------------------------------------------ WhatsApp & SMS */

export const WHATSAPP_FORM = 'whatsapp'
export const SMS_FORM = 'sms'

export type MessagingChannel = 'whatsapp' | 'sms'
export type MessagingMode = 'test' | 'live'
export type MessagingProvider = 'meta' | 'twilio' | 'vonage' | 'infobip'

/** A WhatsApp or SMS connection: Test (sandbox) and Live (production) credentials, and which one is used. */
export type MessagingConnection = {
  id: string
  name: string
  provider: MessagingProvider
  enabled: boolean
  mode: MessagingMode
  test: Record<string, string>
  live: Record<string, string>
}

export type CredentialField = { key: string; label: string; secret?: boolean; optional?: boolean; placeholder?: string; hint?: string; /** A web address: https, public. */ kind?: 'url' }

/** Must match premium libs/modules/cms/src/messaging.ts PROVIDER_FIELDS. */
export const MESSAGING_PROVIDERS: Record<MessagingChannel, Partial<Record<MessagingProvider, { label: string; fields: CredentialField[]; testNote: string }>>> = {
  whatsapp: {
    meta: {
      label: 'Meta WhatsApp Cloud API',
      testNote: 'Test: the test phone number and temporary token from Meta for Developers. Only numbers added as recipients there receive messages.',
      fields: [
        { key: 'phoneNumberId', label: 'Phone number ID', placeholder: '1234567890' },
        { key: 'accessToken', label: 'Access token', secret: true },
        { key: 'businessAccountId', label: 'Business account ID', optional: true },
        { key: 'templateName', label: 'Template name', optional: true, placeholder: 'hello_world', hint: 'Approved template used to start a conversation' },
        { key: 'templateLanguage', label: 'Template language', optional: true, placeholder: 'en_US' },
        { key: 'endpoint', label: 'Endpoint URL', optional: true, kind: 'url', placeholder: 'https://graph.facebook.com/v21.0', hint: 'Empty uses the one shown' },
      ],
    },
    twilio: {
      label: 'Twilio WhatsApp',
      testNote: 'Test: Twilio’s WhatsApp sandbox number (+14155238886). Recipients first send the join code to the sandbox.',
      fields: [
        { key: 'accountSid', label: 'Account SID', placeholder: 'AC…' },
        { key: 'authToken', label: 'Auth token', secret: true },
        { key: 'from', label: 'WhatsApp sender', placeholder: '+14155238886' },
        { key: 'endpoint', label: 'Endpoint URL', optional: true, kind: 'url', placeholder: 'https://api.twilio.com', hint: 'Empty uses the one shown' },
      ],
    },
    infobip: {
      label: 'Infobip WhatsApp',
      testNote: 'Test: your Infobip trial account and its WhatsApp test sender. A trial account only sends to the numbers verified on it.',
      fields: [
        { key: 'endpoint', label: 'Endpoint URL (API base URL)', kind: 'url', placeholder: 'https://xxxxx.api.infobip.com', hint: 'On your Infobip home page' },
        { key: 'apiKey', label: 'API key', secret: true, hint: 'With the WhatsApp message:send scope' },
        { key: 'from', label: 'WhatsApp sender', placeholder: '447860099299' },
        { key: 'templateName', label: 'Template name', optional: true, placeholder: 'booking_update', hint: 'Approved template without variables. Empty sends the text, which only arrives within 24 hours of the customer’s last message' },
        { key: 'templateLanguage', label: 'Template language', optional: true, placeholder: 'en_GB' },
      ],
    },
  },
  sms: {
    twilio: {
      label: 'Twilio SMS',
      testNote: 'Test: Twilio test credentials and the magic sender +15005550006. Nothing is delivered or charged.',
      fields: [
        { key: 'accountSid', label: 'Account SID', placeholder: 'AC…' },
        { key: 'authToken', label: 'Auth token', secret: true },
        { key: 'from', label: 'Sender number', optional: true, placeholder: '+447…', hint: 'Or use a messaging service' },
        { key: 'messagingServiceSid', label: 'Messaging service SID', optional: true, placeholder: 'MG…' },
        { key: 'endpoint', label: 'Endpoint URL', optional: true, kind: 'url', placeholder: 'https://api.twilio.com', hint: 'Empty uses the one shown' },
      ],
    },
    vonage: {
      label: 'Vonage SMS',
      testNote: 'Test: a Vonage trial account. It only sends to the numbers verified on that account.',
      fields: [
        { key: 'apiKey', label: 'API key' },
        { key: 'apiSecret', label: 'API secret', secret: true },
        { key: 'from', label: 'Sender', placeholder: 'PremiumTrf', hint: 'Number or up to 11 letters' },
        { key: 'endpoint', label: 'Endpoint URL', optional: true, kind: 'url', placeholder: 'https://rest.nexmo.com', hint: 'Empty uses the one shown' },
      ],
    },
    infobip: {
      label: 'Infobip SMS',
      testNote: 'Test: your Infobip trial account. It only sends to the numbers verified on it.',
      fields: [
        { key: 'endpoint', label: 'Endpoint URL (API base URL)', kind: 'url', placeholder: 'https://xxxxx.api.infobip.com', hint: 'On your Infobip home page' },
        { key: 'apiKey', label: 'API key', secret: true, hint: 'With the SMS message:send scope' },
        { key: 'from', label: 'Sender', placeholder: 'PremiumTrf', hint: 'Number or up to 11 letters, registered with Infobip' },
      ],
    },
  },
}

const MESSAGING_FORM: Record<MessagingChannel, string> = { whatsapp: WHATSAPP_FORM, sms: SMS_FORM }
export const messagingFormKey = (channel: MessagingChannel) => MESSAGING_FORM[channel]

function credentialSet(channel: MessagingChannel, provider: MessagingProvider, raw: unknown): Record<string, string> {
  const row = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const out: Record<string, string> = {}
  for (const field of MESSAGING_PROVIDERS[channel][provider]?.fields ?? []) out[field.key] = String(row[field.key] ?? '').slice(0, 400)
  return out
}

export function readMessaging(channel: MessagingChannel, raw: Record<string, Val> | undefined): MessagingConnection[] {
  const rows: MessagingConnection[] = []
  const seen = new Set<string>()
  let enabledTaken = false
  for (const item of rowsOf(raw, 'connections')) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const id = rowId(row.id)
    const provider = String(row.provider ?? '') as MessagingProvider
    if (!id || seen.has(id) || !MESSAGING_PROVIDERS[channel][provider]) continue
    seen.add(id)
    const enabled = row.enabled === true && !enabledTaken
    if (enabled) enabledTaken = true
    rows.push({
      id,
      name: String(row.name ?? '').slice(0, 60),
      provider,
      enabled,
      mode: row.mode === 'live' ? 'live' : 'test',
      test: credentialSet(channel, provider, row.test),
      live: credentialSet(channel, provider, row.live),
    })
  }
  return rows
}

export function messagingForm(rows: MessagingConnection[]): Record<string, Val> {
  return { connections: JSON.stringify(rows) }
}

/** What is wrong with an endpoint URL, or ''. The server checks it again before it sends. */
export function endpointProblem(value: string): string {
  const typed = value.trim()
  if (!typed) return ''
  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`)
  } catch {
    return 'is not a web address'
  }
  if (url.protocol !== 'https:') return 'must start with https://'
  if (url.username || url.password) return 'must not contain a user name or password'
  const host = url.hostname.toLowerCase()
  if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) || /(^|\.)(localhost|local|internal|intranet|lan|home|corp|test|invalid|example|arpa)$/.test(host)) return 'must be a public web address'
  return ''
}

/** The first required credential that is empty for a mode, or ''. */
export function missingField(channel: MessagingChannel, row: MessagingConnection, mode: MessagingMode): CredentialField | null {
  const spec = MESSAGING_PROVIDERS[channel][row.provider]
  const set = row[mode]
  const missing = spec?.fields.find((f) => !f.optional && !set[f.key]?.trim())
  if (missing) return missing
  if (channel === 'sms' && row.provider === 'twilio' && !set.from?.trim() && !set.messagingServiceSid?.trim()) return spec!.fields.find((f) => f.key === 'from')!
  return null
}

export function messagingIssue(channel: MessagingChannel, rows: MessagingConnection[]): string {
  const what = channel === 'whatsapp' ? 'WhatsApp' : 'SMS'
  if (rows.length > 5) return `You can keep up to 5 ${what} connections`
  const seen = new Set<string>()
  for (const row of rows) {
    const name = row.name.trim()
    if (name.length < 2) return `Name each ${what} connection`
    const key = name.toLowerCase()
    if (seen.has(key)) return `${what} connection names have to be different`
    seen.add(key)
    for (const mode of ['test', 'live'] as const) {
      const problem = endpointProblem(row[mode].endpoint ?? '')
      if (problem) return `${name}: the ${mode === 'live' ? 'Live' : 'Test'} endpoint URL ${problem}`
    }
    if (row.enabled) {
      const missing = missingField(channel, row, row.mode)
      if (missing) return `Add the ${row.mode === 'live' ? 'Live' : 'Test'} ${missing.label.toLowerCase()} before turning ${name} on`
    }
  }
  return ''
}

export function blankMessaging(channel: MessagingChannel, provider: MessagingProvider = channel === 'whatsapp' ? 'meta' : 'twilio'): MessagingConnection {
  return {
    id: settingId(),
    name: MESSAGING_PROVIDERS[channel][provider]?.label ?? provider,
    provider,
    enabled: false,
    mode: 'test',
    test: credentialSet(channel, provider, {}),
    live: credentialSet(channel, provider, {}),
  }
}
