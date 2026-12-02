import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, CircleAlert } from 'lucide-react'
import { spring } from '../lib/motion'
import { accessExpiresAt, currentAdmin, refreshSession, requestStatus, signIn, signOut, verifyStaffCode, type StaffCode } from './authApi'
import { catalogToMap, createOfficeRole as postOfficeRole, deleteOfficeRole as removeOfficeRole, loadOfficeCatalog, saveOfficeAccess as putOfficeAccess, type Confirmation, type CreateOfficeBody, type OfficeCatalog, type SaveOfficeBody } from './officeApi'
import { createLeadRow, deleteLeadRow, isLeadCollection, loadLeadBundle, saveLeadSettings, updateLeadRow, type LeadBundle, type LeadCollection } from './leadApi'
import { convertSalesQuote, createQuoteRow, deleteQuoteRow, isQuoteCollection, loadQuoteBundle, markQuoteReady, saveQuoteSettings, updateQuoteRow, type QuoteBundle, type QuoteCollection } from './quoteApi'
import { createOpportunity, updateOpportunity } from './opportunityApi'
import { createAccount, mergeCustomers as mergeCustomerPair, updateAccount } from './commercialApi'
import { listStaff, type StaffAccount } from './staffApi'
import { syncCustomers } from './customers/link'
import { goHome } from '../lib/route'
import { createCustomer, customerBody, deleteCustomer, listCustomers, mergeCustomers, updateCustomer, type ApiCustomer } from './customerApi'
import { BRAND_LABEL, BRANDS, brandFormKey, contentTransition, deleteBrandRow, isBrand, isBrandCollection, isBrandForm, isWorkflowCollection, loadBrandContent, loadLastIds, saveBrandForm, saveBrandRow, type BrandContent, type WorkflowAction } from './cmsApi'
import { readSiteSettings } from './settings/brandConfig'
import { fleetTiers, scopeFleetRecords } from './fleetBrand'
import { createFleetType, deleteFleetRecord, isFleetRecord, loadFleet, overlayFleet, persistVehicle, saveFleetRecord, setFleetTypeStatus, type FleetRecord, type FleetSnapshot } from './fleetApi'
import type { FleetImportKind } from './fleetImport'
import { DAY, dateOnly, iso, makeSeed } from './seed'
import type { BrandId } from '../data/ceo'
import type { Rec, Val, Account, Admin, AdminData, Airport, Booking, BookingStatus, Brand, Customer, Driver, Invoice, SiteSettings, Vehicle, VehicleClass } from './types'

// Sample-data backend for the admin. Lives above the theme switch (see main.tsx) so
// nothing resets when the layout remounts; persisted to localStorage per browser.

const DATA_KEY = 'pt-admin-data-v1'

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
function save(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    // storage unavailable or full — keep working in memory
    return false
  }
}

/** Saved data from an older build gains any collections added since, without losing edits. */
function loadData(): AdminData {
  const seed = makeSeed()
  const stored = load<Partial<AdminData>>(DATA_KEY)
  if (!stored) return seed
  return { ...seed, ...stored, records: { ...seed.records, ...stored.records }, forms: { ...seed.forms, ...stored.forms } }
}

const BRAND_KEY = 'pt-admin-brand'

/** The brands a signed-in person may work on, from their staff account. Every brand before sign-in. */
function brandsOf(session: Admin | null): Brand[] {
  if (!session) return BRANDS
  return BRANDS.filter((b) => (session.brands ?? BRANDS).includes(b))
}

/** The toolbar brand, kept within what this person may use. "All" only for more than one brand. */
function effectiveBrand(picked: BrandId, allowed: Brand[]): BrandId {
  if (allowed.length === 1) return allowed[0]
  return picked === 'all' || allowed.includes(picked) ? picked : 'all'
}

/**
 * What the pages see for the brand picked in the toolbar. Website and SEO rows carry the
 * brand whose database they live in; "All brands" shows the rows of every brand this person
 * may use. Settings forms are kept per brand; "All brands" shows the first such brand's copy.
 */
/** Leads and quotations carry a brand of their own (core database, not the brand CMS). */
const SALES_COLLECTIONS = new Set(['leads', 'quotations', 'opportunities', 'affiliates'])
const isSalesCollection = (coll: string) => SALES_COLLECTIONS.has(coll)

function normalizeStoredLead(row: Rec): Rec {
  return row.stage === 'Proposal' ? { ...row, stage: 'Quote' } : row
}
const LEAD_CHILDREN = ['leadActivities', 'leadEvents', 'leadRecords'] as const
const QUOTE_CHILDREN = ['quotationVersions', 'quotationEvents', 'quotationOffers', 'quotationFollowUps'] as const

function scopeToBrand(data: AdminData, brand: BrandId, allowed: Brand[]): AdminData {
  const every = allowed.length === BRANDS.length
  const visible = (row: Rec) => (isBrand(row.brand) ? (brand === 'all' ? allowed.includes(row.brand) : row.brand === brand) : every)
  const records: Record<string, Rec[]> = {}
  for (const [coll, rows] of Object.entries(data.records)) {
    const scoped = isBrandCollection(coll) || isSalesCollection(coll) ? rows.filter(visible) : scopeFleetRecords(coll, rows, fleetTiers(brand, allowed), data.classes)
    records[coll] = coll === 'leads' ? scoped.map(normalizeStoredLead) : scoped
  }
  // Notes, events and offers follow the lead or quotation they belong to
  const leadRefs = new Set((records.leads ?? []).map((row) => String(row.ref)))
  const quoteRefs = new Set((records.quotations ?? []).map((row) => String(row.ref)))
  for (const coll of LEAD_CHILDREN) if (records[coll]) records[coll] = records[coll].filter((row) => !row.leadRef || leadRefs.has(String(row.leadRef)))
  for (const coll of QUOTE_CHILDREN) if (records[coll]) records[coll] = records[coll].filter((row) => !row.quoteRef || quoteRefs.has(String(row.quoteRef)))
  const forms = { ...data.forms }
  for (const key of new Set(Object.keys(data.forms).map((name) => name.split('@')[0]))) {
    if (!isBrandForm(key)) continue
    const own = brand === 'all' ? allowed.map((b) => data.forms[brandFormKey(key, b)]).find(Boolean) : data.forms[brandFormKey(key, brand)]
    if (own) forms[key] = { ...data.forms[key], ...own }
  }
  const settings = settingsFor(data, brand)
  return { ...data, records, forms, settings }
}

/** Company and charges for the toolbar brand. All Brands keeps the shared copy. */
function settingsFor(data: AdminData, brand: BrandId): SiteSettings {
  return brand === 'all' || !isBrand(brand) ? data.settings : readSiteSettings(data.forms[brandFormKey('siteSettings', brand)], data.settings, brand)
}

const nextId = (xs: { id: number }[]) => xs.reduce((m, x) => Math.max(m, x.id), 0) + 1
const upsert = <T extends { id: number }>(xs: T[], item: T) => (xs.some((x) => x.id === item.id) ? xs.map((x) => (x.id === item.id ? item : x)) : [item, ...xs])

export type BookingDraft = Omit<Booking, 'id' | 'ref' | 'createdAt'> & { id?: number }

function useAdminState() {
  const [data, setData] = useState<AdminData>(loadData)
  const [session, setSession] = useState<Admin | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [office, setOffice] = useState<OfficeCatalog | null>(null)
  const [officeReady, setOfficeReady] = useState(false)
  const [officeError, setOfficeError] = useState<string | null>(null)
  const officeRef = useRef<OfficeCatalog | null>(null)
  const officeGen = useRef(0)
  const dataRef = useRef(data)
  dataRef.current = data
  const leadReady = useRef(false)
  const leadBundle = useRef<LeadBundle | null>(null)
  const leadIds = useRef<Record<LeadCollection, Set<number>>>({ leads: new Set(), leadSources: new Set(), leadActivities: new Set(), leadEvents: new Set(), leadRecords: new Set() })
  const opportunityIds = useRef(new Set<number>())
  const leadTails = useRef(new Map<string, Promise<void>>())
  const quoteReady = useRef(false)
  const quoteBundle = useRef<QuoteBundle | null>(null)
  const quoteIds = useRef<Record<QuoteCollection, Set<number>>>({ quotations: new Set(), quotationVersions: new Set(), quotationEvents: new Set() })
  const quoteTails = useRef(new Map<string, Promise<void>>())
  const customerReady = useRef(false)
  const customerBundle = useRef<ApiCustomer[] | null>(null)
  const customerTails = useRef(new Map<number, Promise<void>>())
  const [picked, setBrandState] = useState<BrandId>(() => {
    const saved = load<string>(BRAND_KEY)
    return saved === 'all' || isBrand(saved) ? saved : 'all'
  })
  // Staff see and edit only the brands on their account
  const allowed = useMemo(() => brandsOf(session), [session])
  const brand = effectiveBrand(picked, allowed)
  const brandRef = useRef(brand)
  brandRef.current = brand
  const allowedRef = useRef(allowed)
  allowedRef.current = allowed
  /** Brands whose website and SEO content came from their database this session. */
  const contentReady = useRef(new Set<Brand>())
  /** Highest row id per collection across every brand, including brands this person can't see. */
  const lastIds = useRef<Record<string, number>>({})
  const contentTails = useRef(new Map<string, Promise<void>>())
  const contentGen = useRef(0)
  const fleetReady = useRef(false)
  const fleetSnap = useRef<FleetSnapshot | null>(null)
  const fleetGen = useRef(0)
  /** Bumped when a make, price, or event is saved, so a list already in flight cannot wipe that row. */
  const fleetEpoch = useRef(0)
  const [staff, setStaff] = useState<StaffAccount[]>([])
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'ok' | 'error' } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const [storageFull, setStorageFull] = useState(false)
  useEffect(() => {
    setStorageFull(!save(DATA_KEY, data))
  }, [data])
  useEffect(() => {
    // Older builds stored a local admin id and treated it as a signed-in session.
    try { localStorage.removeItem('pt-admin-session') } catch { /* private mode */ }
    let live = true
    const finish = (next: Admin | null) => {
      if (!live) return
      setSession(next)
      setAuthReady(true)
    }
    refreshSession()
      .then((pair) => (pair ? currentAdmin() : null))
      .then((next) => finish(next))
      .catch(() => finish(null))
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    if (!session) return
    let timer = 0
    const arm = () => {
      timer = window.setTimeout(() => {
        void refreshSession().then((pair) => {
          if (!pair) setSession(null)
          else arm()
        })
      }, Math.max(5_000, accessExpiresAt() - Date.now()))
    }
    const wake = () => {
      if (document.visibilityState !== 'visible' || Date.now() < accessExpiresAt()) return
      void refreshSession().then((pair) => {
        if (!pair) setSession(null)
      })
    }
    document.addEventListener('visibilitychange', wake)
    arm()
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.clearTimeout(timer)
    }
  }, [session])
  useEffect(() => {
    if (!session?.apiId) {
      setStaff([])
      return
    }
    let live = true
    const load = () => {
      listStaff()
        .then((rows) => {
          if (live) setStaff(rows)
        })
        .catch(() => {
          if (live) setStaff([])
        })
    }
    load()
    const wake = () => {
      if (document.visibilityState === 'visible') load()
    }
    document.addEventListener('visibilitychange', wake)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', wake)
    }
  }, [session?.apiId])

  /** Short message at the bottom of the screen. Pass 'error' for failures, so it isn't shown with a success tick. */
  const notify = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), text, tone })
    toastTimer.current = setTimeout(() => setToast(null), 2600)
  }, [])

  const applyCatalog = useCallback((catalog: OfficeCatalog) => {
    officeRef.current = catalog
    setOffice(catalog)
    setOfficeError(null)
    setData((current) => ({ ...current, forms: { ...current.forms, roles: catalogToMap(catalog) } }))
  }, [])

  const loadOffice = useCallback(async () => {
    const ticket = ++officeGen.current
    setOfficeReady(false)
    try {
      const catalog = await loadOfficeCatalog()
      if (ticket !== officeGen.current) return
      applyCatalog(catalog)
    } catch (error) {
      if (ticket !== officeGen.current) return
      officeRef.current = null
      setOffice(null)
      setOfficeError(error instanceof Error ? error.message : 'Roles couldn’t be loaded')
    } finally {
      if (ticket === officeGen.current) setOfficeReady(true)
    }
  }, [applyCatalog])

  useEffect(() => {
    if (!session) return
    void loadOffice()
  }, [session?.apiId, loadOffice])

  const applyLeadBundle = useCallback((bundle: LeadBundle) => {
    leadBundle.current = bundle
    leadIds.current = {
      leads: new Set(bundle.leads.map((row) => row.id)),
      leadSources: new Set(bundle.sources.map((row) => row.id)),
      leadActivities: new Set(bundle.activities.map((row) => row.id)),
      leadEvents: new Set(bundle.events.map((row) => row.id)),
      leadRecords: new Set((bundle.records ?? []).map((row) => row.id)),
    }
    setData((current) => {
      // Leads aren't customers. The server adds the customer when a lead is converted.
      const next = {
        ...current,
        records: { ...current.records, leads: bundle.leads.map(normalizeStoredLead), leadSources: bundle.sources, leadActivities: bundle.activities, leadEvents: bundle.events, leadRecords: bundle.records ?? [], opportunities: bundle.opportunities ?? current.records.opportunities ?? [] },
        forms: { ...current.forms, leads: bundle.settings },
      }
      dataRef.current = next
      return next
    })
    opportunityIds.current = new Set((bundle.opportunities ?? []).map((row) => row.id))
    leadReady.current = true
  }, [])

  useEffect(() => {
    if (!session?.apiId) {
      leadReady.current = false
      return
    }
    let cancel = false
    leadReady.current = false
    void (async () => {
      try {
        const bundle = await loadLeadBundle()
        if (!cancel) applyLeadBundle(bundle)
      } catch (error) {
        if (!cancel) notify(error instanceof Error ? error.message : 'Leads couldn’t be loaded')
      }
    })()
    return () => {
      cancel = true
    }
  }, [session?.apiId, applyLeadBundle, notify])

  const applyQuoteBundle = useCallback((bundle: QuoteBundle) => {
    quoteBundle.current = bundle
    quoteIds.current = {
      quotations: new Set(bundle.quotations.map((row) => row.id)),
      quotationVersions: new Set(bundle.versions.map((row) => row.id)),
      quotationEvents: new Set(bundle.events.map((row) => row.id)),
    }
    setData((current) => {
      const next = {
        ...current,
        records: {
          ...current.records,
          quotations: bundle.quotations,
          quotationVersions: bundle.versions,
          quotationEvents: bundle.events,
          quotationOffers: bundle.offers ?? [],
          quotationFollowUps: bundle.followUps ?? [],
        },
        forms: bundle.settings ? { ...current.forms, quotations: { ...current.forms.quotations, ...bundle.settings } } : current.forms,
      }
      dataRef.current = next
      return next
    })
    quoteReady.current = true
  }, [])

  /** Quotations again from the server, after a negotiation step changed several rows at once. */
  const reloadQuotes = useCallback(async () => {
    try {
      applyQuoteBundle(await loadQuoteBundle())
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Quotations couldn’t be reloaded')
    }
  }, [applyQuoteBundle, notify])

  useEffect(() => {
    if (!session?.apiId) {
      quoteReady.current = false
      return
    }
    let cancel = false
    quoteReady.current = false
    setData((current) => {
      const next = { ...current, records: { ...current.records, quotations: [], quotationVersions: [], quotationEvents: [], quotationOffers: [], quotationFollowUps: [] } }
      dataRef.current = next
      return next
    })
    void (async () => {
      try {
        const bundle = await loadQuoteBundle()
        if (!cancel) applyQuoteBundle(bundle)
      } catch (error) {
        if (!cancel) notify(error instanceof Error ? error.message : 'Quotations couldn’t be loaded')
      }
    })()
    return () => {
      cancel = true
    }
  }, [session?.apiId, applyQuoteBundle, notify])

  /** Customer list from the server. A newer call wins; an older answer that arrives late is ignored. */
  const customerGen = useRef(0)
  const loadCustomers = useCallback(async (quiet = false) => {
    const ticket = ++customerGen.current
    try {
      const remote = await listCustomers()
      if (ticket !== customerGen.current) return
      customerBundle.current = remote
      setData((current) => {
        const used = current.bookings.map((b) => b.customerId)
        const next = { ...current, customers: mergeCustomers(current.customers, remote, current.accounts, used) }
        dataRef.current = next
        return next
      })
      customerReady.current = true
    } catch (error) {
      if (!quiet && ticket === customerGen.current) notify(error instanceof Error ? error.message : 'Customers couldn’t be loaded', 'error')
    }
  }, [notify])

  useEffect(() => {
    if (!session?.apiId) {
      customerReady.current = false
      return
    }
    customerReady.current = false
    void loadCustomers()
    // New B2C sign-ups and converted leads show up when the tab comes back into view
    const wake = () => {
      if (document.visibilityState === 'visible') void loadCustomers(true)
    }
    document.addEventListener('visibilitychange', wake)
    return () => {
      customerGen.current += 1
      document.removeEventListener('visibilitychange', wake)
    }
  }, [session?.apiId, loadCustomers])

  /**
   * Website and SEO content of each brand this person may use, each from its own database, plus
   * the highest id per collection across all brands so new rows never reuse another brand's id.
   * A brand that fails to load keeps what this device had for it.
   */
  const loadContent = useCallback(async (quiet = false) => {
    const ticket = ++contentGen.current
    const mine = allowedRef.current
    const [ids, ...results] = await Promise.allSettled([loadLastIds(), ...mine.map((b) => loadBrandContent(b))])
    if (ticket !== contentGen.current) return
    if (ids.status === 'fulfilled') lastIds.current = ids.value as Record<string, number>
    const loaded = new Map<Brand, BrandContent>()
    const failed: string[] = []
    results.forEach((result, i) => {
      if (result.status === 'fulfilled') loaded.set(mine[i], result.value as BrandContent)
      else failed.push(`${BRAND_LABEL[mine[i]]}: ${result.reason instanceof Error ? result.reason.message : 'not available'}`)
    })
    for (const b of loaded.keys()) contentReady.current.add(b)
    if (loaded.size || mine.length < BRANDS.length) {
      setData((current) => {
        const records = { ...current.records }
        const colls = new Set([...Object.keys(records), ...[...loaded.values()].flatMap((content) => Object.keys(content.records))])
        for (const coll of colls) {
          if (!isBrandCollection(coll)) continue
          // Rows of a brand that loaded come from its database. Rows of brands this person can't use,
          // and rows without a brand (sample data), are dropped from this device.
          const kept = (records[coll] ?? []).filter((row) => isBrand(row.brand) && mine.includes(row.brand) && !loaded.has(row.brand))
          const fresh = [...loaded.values()].flatMap((content) => content.records[coll] ?? [])
          records[coll] = [...fresh, ...kept].sort((a, b) => b.id - a.id)
        }
        const forms = { ...current.forms }
        for (const b of BRANDS) {
          if (mine.includes(b) && !loaded.has(b)) continue
          for (const name of Object.keys(forms)) if (name.endsWith(`@${b}`)) delete forms[name]
          for (const [key, values] of Object.entries(loaded.get(b)?.settings ?? {})) forms[brandFormKey(key, b)] = values
        }
        const next = { ...current, records, forms }
        dataRef.current = next
        return next
      })
    }
    if (failed.length && !quiet) notify(`Website content couldn’t be loaded for ${failed.join('; ')}`, 'error')
  }, [notify])

  const allowedKey = allowed.join(',')
  useEffect(() => {
    if (!session?.apiId) {
      contentReady.current.clear()
      return
    }
    contentReady.current.clear()
    void loadContent()
    return () => {
      contentGen.current += 1
    }
  }, [session?.apiId, allowedKey, loadContent])

  /** A row id no brand uses yet: above this device's rows and the highest id across all brands. */
  function freshContentId(coll: string, list: Rec[]) {
    const id = Math.max(nextId(list), (lastIds.current[coll] ?? 0) + 1)
    lastIds.current = { ...lastIds.current, [coll]: id }
    return id
  }

  /** The brand a website or SEO row belongs to: its domain's, its own, its page's, else the brand picked in the toolbar. */
  function brandFor(coll: string, rec: Rec): Brand {
    const recs = dataRef.current.records
    const domain = coll !== 'seoDomains' && rec.domainId ? recs.seoDomains?.find((row) => row.id === Number(rec.domainId))?.brand : undefined
    if (isBrand(domain)) return domain
    if (isBrand(rec.brand)) return rec.brand
    const prev = recs[coll]?.find((row) => row.id === rec.id)?.brand
    if (isBrand(prev)) return prev
    const page = rec.pageId ? recs.seoPages?.find((row) => row.id === Number(rec.pageId))?.brand : undefined
    if (isBrand(page)) return page
    return brandRef.current === 'all' ? (allowedRef.current[0] ?? 'pt') : brandRef.current
  }

  /** Save one website or SEO row to its brand's database; when it moved brand, remove it from the old one. */
  /** Lays server fields over one content row, in the ref and in state. */
  function mergeContentRow(coll: string, id: number, fields: Partial<Rec>) {
    const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as Record<string, Val>
    const update = (rows: Rec[] | undefined): Rec[] => (rows ?? []).map((r) => (r.id === id ? { ...r, ...clean } : r))
    dataRef.current = { ...dataRef.current, records: { ...dataRef.current.records, [coll]: update(dataRef.current.records[coll]) } }
    setData((d) => ({ ...d, records: { ...d.records, [coll]: update(d.records[coll]) } }))
  }

  function pushContent(coll: string, id: number, from?: Brand) {
    if (!session?.apiId) return
    const key = `${coll}:${id}`
    const prev = contentTails.current.get(key) ?? Promise.resolve()
    const next = prev.then(async () => {
      const row = dataRef.current.records[coll]?.find((item) => item.id === id)
      if (!row || !isBrand(row.brand)) return
      const to = row.brand
      if (!allowedRef.current.includes(to)) {
        notify(`Your account doesn’t have access to ${BRAND_LABEL[to]}`, 'error')
        return
      }
      if (!contentReady.current.has(to)) {
        notify(`${BRAND_LABEL[to]} content isn’t connected, so this was saved on this device only`, 'error')
        return
      }
      try {
        const saved = await saveBrandRow(to, coll, row, from && contentReady.current.has(from) ? from : undefined)
        // Pages, blogs and SEO pages: the server decides the status and version after an edit
        if (isWorkflowCollection(coll) && saved) mergeContentRow(coll, id, { status: saved.status, version: saved.version, workflow: saved.workflow, ...(coll === 'blogs' ? { slug: saved.slug } : {}) })
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Couldn’t save that change', 'error')
        // Another brand already holds this id: reload so the next save picks a free one
        if (requestStatus(error) === 409) void loadContent(true)
      }
    })
    contentTails.current.set(key, next)
  }

  /** A new local customer id that no customer or booking uses (sample bookings keep ids of dropped sample customers). */
  function freshCustomerId() {
    const d = dataRef.current
    return Math.max(0, ...d.customers.map((c) => c.id), ...d.bookings.map((b) => b.customerId)) + 1
  }

  /** Put a customer in the list now, so a save that follows sees it. */
  function rememberCustomer(row: Customer) {
    dataRef.current = { ...dataRef.current, customers: upsert(dataRef.current.customers, row) }
    setData((d) => ({ ...d, customers: upsert(d.customers, row) }))
  }

  /** Send one customer to the API: create when it has no server id yet, otherwise update. One request at a time per customer. */
  function pushCustomer(id: number, before?: Customer) {
    if (!session?.apiId || !customerReady.current) return
    const prev = customerTails.current.get(id) ?? Promise.resolve()
    const next = prev.then(async () => {
      const row = dataRef.current.customers.find((c) => c.id === id)
      if (!row) return
      const body = customerBody(row, dataRef.current.accounts)
      if (!body) {
        if (!row.apiId) notify('Saved on this device only. Add an email to keep this customer on the server.', 'error')
        return
      }
      // Priority, brand and other local-only changes don't need a request
      if (row.apiId && before && JSON.stringify(customerBody(before, dataRef.current.accounts)) === JSON.stringify(body)) return
      try {
        const saved = row.apiId ? await updateCustomer(row.apiId, body) : await createCustomer(body)
        if (saved.id !== row.apiId || row.pending) {
          const linked = { ...(dataRef.current.customers.find((c) => c.id === id) ?? row), apiId: saved.id, pending: undefined }
          rememberCustomer(linked)
        }
      } catch (error) {
        if (row.apiId && requestStatus(error) === 404) {
          // Deleted on the server (e.g. from another tab): refresh, which drops this stale row
          notify('This customer was already deleted. The list has been refreshed.', 'error')
          void loadCustomers(true)
          return
        }
        notify(error instanceof Error ? error.message : 'Couldn’t save that customer', 'error')
      }
    })
    customerTails.current.set(id, next)
  }

  function rememberLead(coll: LeadCollection, row: Rec) {
    const list = dataRef.current.records[coll] ?? []
    dataRef.current = { ...dataRef.current, records: { ...dataRef.current.records, [coll]: upsert(list, row) } }
  }

  function pushLead(coll: LeadCollection, id: number, extra?: Rec) {
    if (!session?.apiId || !leadReady.current) return
    const key = `${coll}:${id}`
    const prev = leadTails.current.get(key) ?? Promise.resolve()
    const next = prev.then(async () => {
      const row = dataRef.current.records[coll]?.find((item) => item.id === id)
      if (!row) return
      const known = leadIds.current[coll].has(id)
      const payload = extra ? ({ ...row, ...extra } as Rec) : row
      try {
        const saved = known && coll !== 'leadEvents' ? await updateLeadRow(coll, id, payload) : known ? row : await createLeadRow(coll, payload)
        const extraLead = saved as Rec & { opportunity?: Rec }
        const opportunity = extraLead.opportunity
        const leadSaved = { ...saved } as Rec & { opportunity?: Rec; duplicateRef?: string }
        delete leadSaved.opportunity
        delete leadSaved.duplicateRef
        leadIds.current[coll].add(leadSaved.id)
        if (opportunity?.id) opportunityIds.current.add(opportunity.id)
        setData((current) => {
          const list = (current.records[coll] ?? []).map((item) => {
            if (item.id !== id && item.id !== leadSaved.id) return item
            const nextRow = leadSaved.id !== id ? leadSaved : { ...item, ...(coll === 'leadSources' ? { connectorKeySet: !!leadSaved.connectorKeySet } : {}) }
            return nextRow
          })
          const opportunities = opportunity?.id ? upsert(current.records.opportunities ?? [], opportunity) : current.records.opportunities
          const next = { ...current, records: { ...current.records, [coll]: list, ...(opportunities ? { opportunities } : {}) } }
          dataRef.current = next
          return next
        })
        if (leadSaved.id !== id) leadIds.current[coll].delete(id)
        // The server adds the customer when a lead is converted; fetch it so it shows here
        if (coll === 'leads' && (saved.stage === 'Won' || String(saved.convertedRef ?? '').trim())) void loadCustomers(true)
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Couldn’t save that lead')
      }
    })
    leadTails.current.set(key, next)
  }

  function pushOpportunity(id: number) {
    if (!session?.apiId) return
    const row = dataRef.current.records.opportunities?.find((item) => item.id === id)
    if (!row) return
    const known = opportunityIds.current.has(id)
    void (known ? updateOpportunity(id, row) : createOpportunity(row))
      .then((saved) => {
        opportunityIds.current.add(saved.id)
        if (saved.id !== id) opportunityIds.current.delete(id)
        setData((current) => {
          const list = (current.records.opportunities ?? []).filter((item) => item.id !== id && item.id !== saved.id)
          const next = { ...current, records: { ...current.records, opportunities: [saved, ...list] } }
          dataRef.current = next
          return next
        })
      })
      .catch((error) => notify(error instanceof Error ? error.message : 'Couldn’t save that opportunity', 'error'))
  }

  function rememberQuote(coll: QuoteCollection, row: Rec) {
    const list = dataRef.current.records[coll] ?? []
    dataRef.current = { ...dataRef.current, records: { ...dataRef.current.records, [coll]: upsert(list, row) } }
  }

  function pushQuote(coll: QuoteCollection, id: number) {
    if (!session?.apiId || !quoteReady.current) return
    const key = `${coll}:${id}`
    const prev = quoteTails.current.get(key) ?? Promise.resolve()
    const next = prev.then(async () => {
      const row = dataRef.current.records[coll]?.find((item) => item.id === id)
      if (!row) return
      const known = quoteIds.current[coll].has(id)
      try {
        const saved = known && coll === 'quotations' ? await updateQuoteRow(id, row) : known ? row : await createQuoteRow(coll, row)
        quoteIds.current[coll].add(saved.id)
        if (saved.id !== id) {
          quoteIds.current[coll].delete(id)
          setData((current) => {
            const next = { ...current, records: { ...current.records, [coll]: (current.records[coll] ?? []).map((item) => (item.id === id ? saved : item)) } }
            dataRef.current = next
            return next
          })
        }
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Couldn’t save that quotation')
      }
    })
    quoteTails.current.set(key, next)
  }

  const reloadFleet = useCallback(async () => {
    if (!session?.apiId) return
    const ticket = ++fleetGen.current
    const epoch = fleetEpoch.current
    try {
      const snap = await loadFleet(dataRef.current.classes)
      if (ticket !== fleetGen.current || epoch !== fleetEpoch.current) return
      fleetSnap.current = snap
      fleetReady.current = true
      setData((current) => {
        const next = overlayFleet(current, snap)
        dataRef.current = next
        return next
      })
      if (snap.vehicleError) notify(snap.vehicleError, 'error')
      if (snap.operatorError) notify(snap.operatorError, 'error')
    } catch (error) {
      if (ticket !== fleetGen.current || epoch !== fleetEpoch.current) return
      // A failed list must not block the next save. The row the person just added still has to reach the server.
      fleetReady.current = true
      notify(error instanceof Error ? error.message : 'Fleet couldn’t be loaded', 'error')
    }
  }, [session?.apiId, notify])

  useEffect(() => {
    if (!session?.apiId) {
      fleetReady.current = false
      fleetSnap.current = null
      return
    }
    fleetReady.current = false
    const cleared: AdminData = {
      ...dataRef.current,
      vehicles: [],
      records: { ...dataRef.current.records, makes: [], fleetPrices: [], events: [], operators: [] },
    }
    dataRef.current = cleared
    setData(cleared)
    void reloadFleet()
    return () => {
      fleetGen.current += 1
    }
  }, [session?.apiId, reloadFleet])

  const dropFleetRow = (coll: string, id: number) => {
    setData((current) => {
      const next = { ...current, records: { ...current.records, [coll]: (current.records[coll] ?? []).filter((row) => row.id !== id) } }
      dataRef.current = next
      return next
    })
  }

  const pushFleetRecord = async (coll: FleetRecord, row: Rec, message?: string) => {
    // The list request that is already running does not include this row. Ignore it when it returns.
    fleetEpoch.current += 1
    try {
      const saved = await saveFleetRecord(coll, row, dataRef.current.classes)
      setData((current) => {
        const list = (current.records[coll] ?? []).filter((item) => item.id !== row.id && item.id !== saved.id)
        const next = { ...current, records: { ...current.records, [coll]: upsert(list, saved) } }
        dataRef.current = next
        return next
      })
      fleetReady.current = true
      if (message !== '') notify(message ?? 'Saved')
      void reloadFleet()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Couldn’t save that', 'error')
      if (!row.apiId) dropFleetRow(coll, row.id)
      else void reloadFleet()
    }
  }

  const patch = (fn: (d: AdminData) => Partial<AdminData>) => setData((d) => ({ ...d, ...fn(d) }))
  const patchBooking = (id: number, fn: (b: Booking) => Partial<Booking>) =>
    patch((d) => ({ bookings: d.bookings.map((b) => (b.id === id ? { ...b, ...fn(b) } : b)) }))

  /** Card/cash takings are recorded as payments; account work is billed on invoices. */
  const recordPayment = (d: AdminData, b: Booking): AdminData['payments'] =>
    b.payment === 'Account'
      ? d.payments
      : [{ id: nextId(d.payments), ref: `PAY-${50100 + nextId(d.payments)}`, bookingId: b.id, customerId: b.customerId, amount: b.fare, method: b.payment, status: 'Succeeded', at: iso(Date.now()) }, ...d.payments]

  const actions = {
    /** An error message, null when signed in, or the second step: the code that was emailed. */
    async login(identifier: string, password: string): Promise<string | null | StaffCode> {
      try {
        const next = await signIn(identifier, password)
        if ('codeRequired' in next) return next
        goHome()
        setSession(next)
        return null
      } catch (error) {
        return error instanceof Error ? error.message : 'Sign-in failed'
      }
    },
    /** Throws when the code is refused. */
    async loginCode(challenge: string, code: string): Promise<void> {
      const next = await verifyStaffCode(challenge, code)
      goHome()
      setSession(next)
    },
    logout() {
      officeGen.current += 1
      officeRef.current = null
      leadReady.current = false
      quoteReady.current = false
      customerReady.current = false
      contentGen.current += 1
      contentReady.current.clear()
      setOffice(null)
      setOfficeReady(false)
      setOfficeError(null)
      setSession(null)
      setData((current) => ({ ...current, forms: { ...current.forms, roles: {} } }))
      goHome()
      void signOut()
    },
    reloadOffice() {
      return loadOffice()
    },
    /** The brand picked in the toolbar. Website and SEO pages show and save that brand's content. */
    setBrand(next: BrandId) {
      setBrandState(next)
      save(BRAND_KEY, next)
    },
    reloadContent() {
      return loadContent()
    },
    reloadQuotes() {
      return reloadQuotes()
    },
    /**
     * A review or publishing step on a page, blog or SEO page (Part 28.11). The server checks the
     * SEO rules and who may do it; the row is updated from its answer. Throws with the reason.
     */
    async contentStep(coll: string, row: Rec, action: WorkflowAction, opts: { reason?: string; publishAt?: string } = {}) {
      if (!isBrand(row.brand)) throw new Error('This row has no brand')
      // A save still on its way must land first, or the step would act on the older copy
      await (contentTails.current.get(`${coll}:${row.id}`) ?? Promise.resolve())
      const saved = await contentTransition(row.brand, coll, Number(row.id), action, opts)
      mergeContentRow(coll, Number(row.id), { ...saved, id: row.id, brand: row.brand })
      return saved
    },
    /** Replace one content row with the server's copy, e.g. after a version is restored. */
    applyContentRow(coll: string, row: Rec) {
      mergeContentRow(coll, Number(row.id), row)
    },
    async createOfficeRole(body: CreateOfficeBody) {
      const ticket = officeGen.current
      const catalog = await postOfficeRole(body)
      if (ticket === officeGen.current) {
        applyCatalog(catalog)
        notify('Role added')
      }
      return catalog
    },
    async saveOfficeAccess(body: SaveOfficeBody, confirm?: Confirmation) {
      const ticket = officeGen.current
      const catalog = await putOfficeAccess(body, confirm)
      const map = catalogToMap(catalog)
      if (ticket === officeGen.current) {
        applyCatalog(catalog)
        notify('Permissions saved')
      }
      return map
    },
    async deleteOfficeRole(id: string, confirm?: Confirmation) {
      const ticket = officeGen.current
      const catalog = await removeOfficeRole(id, confirm)
      if (ticket === officeGen.current) {
        applyCatalog(catalog)
        notify('Role deleted')
      }
      return catalog
    },

    saveBooking(draft: BookingDraft) {
      const id = draft.id ?? nextId(data.bookings)
      setData((d) => {
        const existing = d.bookings.find((b) => b.id === draft.id)
        const b: Booking = existing
          ? { ...existing, ...draft, id }
          : { ...draft, id, ref: `${settingsFor(d, brandRef.current).refPrefix}-${10240 + id}`, createdAt: iso(Date.now()) }
        // card bookings are charged at the time of booking
        const charge = !existing && b.payment === 'Card' && b.paid === 'Unpaid'
        const booking = charge ? { ...b, paid: 'Paid' as const } : b
        return { ...d, bookings: upsert(d.bookings, booking), payments: charge ? recordPayment(d, booking) : d.payments }
      })
      notify(draft.id ? 'Booking updated' : 'Booking created')
      return id
    },
    assign(id: number, driverId: number, vehicleId: number) {
      patchBooking(id, (b) => ({ driverId, vehicleId, status: ['Pending', 'Confirmed'].includes(b.status) ? 'Assigned' : b.status }))
      notify('Driver assigned')
    },
    unassign(id: number) {
      patchBooking(id, () => ({ driverId: null, vehicleId: null, status: 'Confirmed' }))
      notify('Driver removed from job')
    },
    setStatus(id: number, status: BookingStatus) {
      setData((d) => {
        const b = d.bookings.find((x) => x.id === id)!
        const settle = status === 'Completed' && b.paid === 'Unpaid' && b.payment === 'Cash'
        const next = { ...b, status, paid: settle ? ('Paid' as const) : b.paid }
        return { ...d, bookings: d.bookings.map((x) => (x.id === id ? next : x)), payments: settle ? recordPayment(d, next) : d.payments }
      })
      notify(`Marked ${status.toLowerCase()}`)
    },
    cancel(id: number, reason: string, refund: boolean) {
      setData((d) => {
        const b = d.bookings.find((x) => x.id === id)!
        const doRefund = refund && b.paid === 'Paid'
        return {
          ...d,
          bookings: d.bookings.map((x) => (x.id === id ? { ...x, status: 'Cancelled', cancelReason: reason, paid: doRefund ? 'Refunded' : x.paid } : x)),
          payments: doRefund ? d.payments.map((p) => (p.bookingId === id && p.status === 'Succeeded' ? { ...p, status: 'Refunded' } : p)) : d.payments,
        }
      })
      notify(refund ? 'Booking cancelled and refunded' : 'Booking cancelled')
    },
    markPaid(id: number) {
      setData((d) => {
        const b = d.bookings.find((x) => x.id === id)!
        const next = { ...b, paid: 'Paid' as const }
        return { ...d, bookings: d.bookings.map((x) => (x.id === id ? next : x)), payments: recordPayment(d, next) }
      })
      notify('Payment recorded')
    },
    refund(paymentId: number) {
      patch((d) => {
        const p = d.payments.find((x) => x.id === paymentId)!
        return {
          payments: d.payments.map((x) => (x.id === paymentId ? { ...x, status: 'Refunded' } : x)),
          bookings: d.bookings.map((b) => (b.id === p.bookingId ? { ...b, paid: 'Refunded' } : b)),
        }
      })
      notify('Refund issued')
    },

    saveDriver(x: Driver) {
      patch((d) => {
        const driver = { ...x, id: x.id || nextId(d.drivers) }
        // one vehicle per driver: take the car away from whoever had it
        const drivers = d.drivers.map((o) => (driver.vehicleId && o.id !== driver.id && o.vehicleId === driver.vehicleId ? { ...o, vehicleId: null } : o))
        return { drivers: upsert(drivers, driver) }
      })
      notify(x.id ? 'Driver updated' : 'Driver added')
    },
    saveVehicle(x: Vehicle) {
      if (!session?.apiId) {
        patch((d) => ({ vehicles: upsert(d.vehicles, { ...x, id: x.id || nextId(d.vehicles) }) }))
        notify(x.id ? 'Vehicle updated' : 'Vehicle added')
        return
      }
      if (!fleetReady.current) {
        notify('Fleet is still loading. Try again in a moment.', 'error')
        return
      }
      const fleetTypeId = dataRef.current.classes.find((item) => item.id === x.classId)?.apiId
      if (!fleetTypeId) {
        notify('Save the fleet type on the server before adding this vehicle', 'error')
        return
      }
      const operators = dataRef.current.records.operators ?? []
      const operatorId = x.operatorId || String(operators.find((item) => item.status === 'ACTIVE')?.apiId ?? operators[0]?.apiId ?? '')
      if (!operatorId) {
        notify('Add an operator before saving a vehicle', 'error')
        return
      }
      const id = x.id || nextId(dataRef.current.vehicles)
      const draft = { ...x, id, operatorId }
      dataRef.current = { ...dataRef.current, vehicles: upsert(dataRef.current.vehicles, draft) }
      patch(() => ({ vehicles: dataRef.current.vehicles }))
      void (async () => {
        try {
          await persistVehicle(draft, fleetTypeId)
          await reloadFleet()
          notify(x.apiId ? 'Vehicle updated' : 'Vehicle added')
        } catch (error) {
          notify(error instanceof Error ? error.message : 'Couldn’t save that vehicle', 'error')
          if (!x.apiId) {
            setData((current) => {
              const next = { ...current, vehicles: current.vehicles.filter((item) => item.id !== id) }
              dataRef.current = next
              return next
            })
          } else {
            void reloadFleet()
          }
        }
      })()
    },
    reloadFleet() {
      return reloadFleet()
    },
    /** Fetch the customer list again (new sign-ups, converted leads). Errors stay quiet; the list keeps what it has. */
    reloadCustomers() {
      if (session?.apiId) void loadCustomers(true)
    },
    saveCustomer(x: Customer, message?: string) {
      const list = dataRef.current.customers
      const before = list.find((c) => c.id === x.id)
      const id = x.id || freshCustomerId()
      const apiId = x.apiId ?? before?.apiId
      // Keep the server link even if the caller's copy predates it; a new one waits for the server
      rememberCustomer({ ...x, id, apiId, pending: session?.apiId && !apiId ? true : undefined })
      if (message !== '') notify(message ?? (x.id ? 'Customer updated' : 'Customer added'))
      pushCustomer(id, before)
      return id
    },
    /**
     * Delete a customer here and on the server. Resolves false (with a message) when the server refuses,
     * e.g. while they still have bookings or quotations.
     */
    async deleteCustomer(id: number): Promise<boolean> {
      const c = dataRef.current.customers.find((x) => x.id === id)
      if (!c) return true
      let suspended = false
      if (c.apiId && session?.apiId) {
        try {
          suspended = (await deleteCustomer(c.apiId)).loginSuspended
        } catch (error) {
          // Already gone on the server (e.g. deleted from another tab): finish the delete here
          if (requestStatus(error) !== 404) {
            notify(error instanceof Error ? error.message : 'Couldn’t delete that customer', 'error')
            return false
          }
        }
      }
      // A save still queued for this customer finds no row once it's removed below, and does nothing
      customerTails.current.delete(id)
      const customers = dataRef.current.customers.filter((x) => x.id !== id)
      const customerRecords = (dataRef.current.records.customerRecords ?? []).filter((r) => r.customerId !== id)
      dataRef.current = { ...dataRef.current, customers, records: { ...dataRef.current.records, customerRecords } }
      setData((d) => ({ ...d, customers: d.customers.filter((x) => x.id !== id), records: { ...d.records, customerRecords: (d.records.customerRecords ?? []).filter((r) => r.customerId !== id) } }))
      if (customerBundle.current && c.apiId) customerBundle.current = customerBundle.current.filter((r) => r.id !== c.apiId)
      notify(suspended ? 'Customer deleted and their website login suspended' : 'Customer deleted')
      return true
    },
    saveAccount(x: Account) {
      const id = x.id || nextId(dataRef.current.accounts)
      const row = { ...x, id }
      patch((d) => ({ accounts: upsert(d.accounts, row) }))
      notify(x.id ? 'Account updated' : 'Account added')
      if (!session?.apiId) return
      const body = { ...row, name: row.company, company: row.company } as Rec
      void (row.serverId ? updateAccount(row.serverId, body) : createAccount(body))
        .then((saved) => {
          setData((current) => {
            const accounts = current.accounts.map((account) => (account.id === id ? { ...account, serverId: Number(saved.id) || account.serverId, ref: String(saved.ref ?? account.ref ?? '') } : account))
            const next = { ...current, accounts }
            dataRef.current = next
            return next
          })
        })
        .catch((error) => notify(error instanceof Error ? error.message : 'Couldn’t save that account', 'error'))
    },
    async mergeOfficeCustomers(keeperId: number, mergedId: number) {
      const keeper = dataRef.current.customers.find((customer) => customer.id === keeperId)
      const merged = dataRef.current.customers.find((customer) => customer.id === mergedId)
      if (!keeper || !merged || keeperId === mergedId) return
      if (session?.apiId && keeper.apiId && merged.apiId) await mergeCustomerPair(keeper.apiId, merged.apiId)
      setData((current) => {
        const next = {
          ...current,
          customers: current.customers.filter((customer) => customer.id !== mergedId),
          bookings: current.bookings.map((booking) => (booking.customerId === mergedId ? { ...booking, customerId: keeperId } : booking)),
          payments: current.payments.map((payment) => (payment.customerId === mergedId ? { ...payment, customerId: keeperId } : payment)),
          records: {
            ...current.records,
            customerRecords: (current.records.customerRecords ?? []).map((row) => (row.customerId === mergedId ? { ...row, customerId: keeperId } : row)),
          },
        }
        dataRef.current = next
        return next
      })
      notify('Customers merged')
    },

    /** Bills every completed, unpaid, not-yet-invoiced account job for this company. */
    createInvoice(accountId: number): boolean {
      const billed = new Set(data.invoices.flatMap((i) => i.bookingIds))
      const custIds = new Set(data.customers.filter((c) => c.accountId === accountId).map((c) => c.id))
      const jobs = data.bookings.filter((b) => custIds.has(b.customerId) && b.payment === 'Account' && b.status === 'Completed' && b.paid === 'Unpaid' && !billed.has(b.id))
      if (!jobs.length) {
        notify('Nothing to invoice for this account')
        return false
      }
      const acc = data.accounts.find((a) => a.id === accountId)!
      const now = Date.now()
      patch((d) => {
        const id = nextId(d.invoices)
        const inv: Invoice = { id, ref: `INV-2026${100 + id}`, accountId, bookingIds: jobs.map((j) => j.id), amount: jobs.reduce((t, j) => t + j.fare, 0), issued: dateOnly(now), due: dateOnly(now + acc.terms * DAY), status: 'Draft' }
        return { invoices: [inv, ...d.invoices] }
      })
      notify(`Invoice drafted for ${jobs.length} job${jobs.length > 1 ? 's' : ''}`)
      return true
    },
    setInvoiceStatus(id: number, status: Invoice['status']) {
      patch((d) => {
        const inv = d.invoices.find((i) => i.id === id)!
        const ids = new Set(inv.bookingIds)
        return {
          invoices: d.invoices.map((i) => (i.id === id ? { ...i, status } : i)),
          bookings: status === 'Paid' ? d.bookings.map((b) => (ids.has(b.id) ? { ...b, paid: 'Paid' } : b)) : d.bookings,
        }
      })
      notify(status === 'Sent' ? 'Invoice sent' : `Invoice marked ${status.toLowerCase()}`)
    },

    savePricing(classes: VehicleClass[], airports: Airport[]) {
      patch(() => ({ classes, airports }))
      notify('Pricing saved')
    },
    saveSettings(settings: SiteSettings) {
      patch(() => ({ settings }))
      notify('Settings saved')
    },
    /** Writes several settings forms for the toolbar brand only. All Brands does not save. */
    saveBrandBundle(forms: Record<string, Record<string, Val>>, message = 'Settings saved') {
      const target = brandRef.current
      if (!isBrand(target)) {
        notify('Choose one brand in the toolbar before saving settings', 'error')
        return
      }
      const copies = Object.fromEntries(Object.entries(forms).map(([key, values]) => [brandFormKey(key, target), values]))
      dataRef.current = { ...dataRef.current, forms: { ...dataRef.current.forms, ...copies } }
      patch((current) => ({ forms: { ...current.forms, ...copies } }))
      if (session?.apiId) {
        if (!contentReady.current.has(target)) {
          notify(`${BRAND_LABEL[target]} isn’t connected, so this was saved on this device only`, 'error')
          return
        }
        void Promise.all(Object.entries(forms).map(([key, values]) => saveBrandForm(target, key, values)))
          .then(() => notify(`${message} for ${BRAND_LABEL[target]}`))
          .catch((error) => notify(error instanceof Error ? error.message : 'Couldn’t save those settings', 'error'))
        return
      }
      notify(`${message} for ${BRAND_LABEL[target]}`)
    },
    saveAdmin(x: Admin) {
      patch((d) => ({ admins: upsert(d.admins, { ...x, id: x.id || nextId(d.admins) }) }))
      notify(x.id ? 'Admin updated' : 'Admin invited')
    },
    /** Add or update a row in one of the list pages. Returns the row's id. */
    async importLeads(rows: Rec[]) {
      if (!session?.apiId || !leadReady.current) throw new Error('Leads are still loading. Try the import again in a moment.')
      const added: Rec[] = []
      const failed: { name: string; reason: string }[] = []
      const events: Rec[] = []
      for (const row of rows) {
        try {
          const saved = await createLeadRow('leads', row)
          leadIds.current.leads.add(saved.id)
          added.push(saved)
          try {
            const event = await createLeadRow('leadEvents', { id: 0, leadRef: String(saved.ref ?? ''), at: String(saved.createdAt ?? ''), title: 'Imported', detail: 'Added from a spreadsheet', stage: String(saved.stage ?? 'New') })
            leadIds.current.leadEvents.add(event.id)
            events.push(event)
          } catch {
            // The lead is saved. A missing timeline line can be added later.
          }
        } catch (error) {
          failed.push({ name: String(row.name || 'Lead'), reason: error instanceof Error ? error.message : 'Couldn’t save this lead' })
        }
      }
      if (added.length) {
        setData((current) => {
          let leads = current.records.leads ?? []
          for (const row of added) leads = upsert(leads, row)
          let leadEvents = current.records.leadEvents ?? []
          for (const row of events) leadEvents = upsert(leadEvents, row)
          const next = { ...current, records: { ...current.records, leads, leadEvents } }
          dataRef.current = next
          return next
        })
        notify(`${added.length} lead${added.length === 1 ? '' : 's'} imported`)
      }
      return { added, failed }
    },
    async importFleet(kind: FleetImportKind, rows: Rec[]) {
      const added: Rec[] = []
      const failed: { name: string; reason: string }[] = []
      const labelOf = (row: Rec) => String(row.name || row.make || row.reg || 'Row')
      fleetEpoch.current += 1
      if (!session?.apiId) {
        if (kind === 'types') {
          const taken = new Set(dataRef.current.classes.map((item) => item.id))
          const sample = dataRef.current.classes.find((item) => item.id === 'saloon') ?? dataRef.current.classes[0]
          const classes = [...dataRef.current.classes]
          for (const row of rows) {
            const base = String(row.name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fleet'
            let id = base
            let n = 2
            while (taken.has(id)) id = `${base}-${n++}`
            taken.add(id)
            classes.push({
              id,
              name: String(row.name ?? ''),
              example: String(row.example ?? ''),
              passengers: Number(row.passengers),
              luggage: Number(row.luggage),
              baseFare: sample?.baseFare ?? 25,
              perMile: sample?.perMile ?? 2.6,
              hourly: sample?.hourly ?? 55,
              minFare: sample?.minFare ?? 45,
              serviceTier: row.serviceTier === 'ANY_CAR' || row.serviceTier === 'CHAUFFEUR' || row.serviceTier === 'TRANSFER' ? row.serviceTier : 'TRANSFER',
              status: row.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
            })
            added.push({ ...row, name: String(row.name ?? '') })
          }
          setData((current) => {
            const next = { ...current, classes }
            dataRef.current = next
            return next
          })
          return { added, failed }
        }
        if (kind === 'vehicles') {
          const vehicles = [...dataRef.current.vehicles]
          for (const row of rows) {
            const id = nextId(vehicles)
            vehicles.unshift({
              id,
              make: String(row.make ?? ''),
              model: String(row.model ?? ''),
              reg: String(row.reg ?? ''),
              classId: String(row.classId ?? ''),
              colour: String(row.colour ?? ''),
              year: Number(row.year) || new Date().getFullYear(),
              motExpiry: '',
              insuranceExpiry: '',
              status: row.status === 'Maintenance' || row.status === 'Off road' ? row.status : 'Available',
              passengers: Number(row.passengers ?? 3),
              luggage: Number(row.luggage ?? 0),
              extraLuggage: Number(row.extraLuggage ?? 0),
              largeLuggage: Number(row.largeLuggage ?? 0),
            })
            added.push({ ...row, id })
          }
          setData((current) => {
            const next = { ...current, vehicles }
            dataRef.current = next
            return next
          })
          return { added, failed }
        }
        const coll = kind === 'makes' ? 'makes' : kind === 'events' ? 'events' : 'fleetPrices'
        const list = [...(dataRef.current.records[coll] ?? [])]
        for (const row of rows) {
          const id = nextId(list)
          list.unshift({ ...row, id })
          added.push({ ...row, id })
        }
        setData((current) => {
          const next = { ...current, records: { ...current.records, [coll]: list } }
          dataRef.current = next
          return next
        })
        return { added, failed }
      }
      for (const row of rows) {
        try {
          if (kind === 'types') {
            const tier = row.serviceTier === 'ANY_CAR' || row.serviceTier === 'CHAUFFEUR' ? row.serviceTier : 'TRANSFER'
            const saved = await createFleetType({
              name: String(row.name ?? ''),
              serviceTier: tier,
              exampleVehicles: String(row.example ?? ''),
              passengers: Number(row.passengers),
              luggage: Number(row.luggage),
            })
            if (row.status === 'INACTIVE') await setFleetTypeStatus(saved.id, 'INACTIVE')
            added.push(row)
          } else if (kind === 'vehicles') {
            const fleetTypeId = dataRef.current.classes.find((item) => item.id === row.classId)?.apiId
            if (!fleetTypeId) throw new Error('Add a fleet type before importing this vehicle')
            await persistVehicle(
              {
                id: 0,
                make: String(row.make ?? ''),
                model: String(row.model ?? ''),
                reg: String(row.reg ?? ''),
                classId: String(row.classId ?? ''),
                colour: String(row.colour ?? ''),
                year: Number(row.year) || new Date().getFullYear(),
                motExpiry: '',
                insuranceExpiry: '',
                status: row.status === 'Maintenance' || row.status === 'Off road' ? row.status : 'Available',
                passengers: Number(row.passengers ?? 3),
                luggage: Number(row.luggage ?? 0),
                extraLuggage: Number(row.extraLuggage ?? 0),
                largeLuggage: Number(row.largeLuggage ?? 0),
                operatorId: String(row.operatorId ?? ''),
              },
              fleetTypeId,
            )
            added.push(row)
          } else {
            const coll = kind === 'makes' ? 'makes' : kind === 'events' ? 'events' : 'fleetPrices'
            await saveFleetRecord(coll, row, dataRef.current.classes)
            added.push(row)
          }
        } catch (error) {
          failed.push({ name: labelOf(row), reason: error instanceof Error ? error.message : 'Couldn’t save this row' })
        }
      }
      await reloadFleet()
      return { added, failed }
    },
    /** Rows the server already stored, such as places found by a map search. */
    absorbRecords(coll: string, rows: Rec[]) {
      if (!rows.length) return
      patch((d) => {
        const merged = rows.reduce((list, row) => upsert(list, row), d.records[coll] ?? [])
        const records = { ...d.records, [coll]: merged }
        dataRef.current = { ...dataRef.current, records }
        return { records }
      })
    },
    saveRecord(coll: string, rec: Rec, message?: string) {
      const list = dataRef.current.records[coll] ?? []
      const id = rec.id || (isBrandCollection(coll) ? freshContentId(coll, list) : nextId(list))
      const secret = coll === 'leadSources' && rec.connectorKey !== undefined ? String(rec.connectorKey) : undefined
      const stored: Rec = { ...rec, id }
      if (coll === 'leadSources') delete stored.connectorKey
      const content = isBrandCollection(coll)
      const movedFrom = content ? list.find((row) => row.id === id)?.brand : undefined
      if (content) stored.brand = brandFor(coll, rec)
      if (isSalesCollection(coll) && !isBrand(stored.brand)) stored.brand = brandRef.current === 'all' ? (allowedRef.current[0] ?? 'pt') : brandRef.current
      // Visible at once to a save that follows in the same tick (bulk imports, versions of a page)
      dataRef.current = { ...dataRef.current, records: { ...dataRef.current.records, [coll]: upsert(list, stored) } }
      patch((d) => {
        const current = d.records[coll] ?? []
        const nextRow: Rec = { ...stored, id: stored.id || nextId(current) }
        if (coll === 'leadSources') delete nextRow.connectorKey
        const records = { ...d.records, [coll]: upsert(current, nextRow) }
        // Without the API (sample mode) a lead still appears as a customer; signed in, the server decides
        return coll === 'leads' && !session?.apiId ? { records, customers: syncCustomers(d.customers, [nextRow]) } : { records }
      })
      if (isLeadCollection(coll)) {
        rememberLead(coll, stored)
        pushLead(coll, id, secret !== undefined ? { id, connectorKey: secret } : undefined)
      }
      if (coll === 'opportunities') pushOpportunity(id)
      if (isQuoteCollection(coll)) {
        rememberQuote(coll, stored)
        pushQuote(coll, id)
      }
      if (content) pushContent(coll, id, isBrand(movedFrom) ? movedFrom : undefined)
      if (session?.apiId && isFleetRecord(coll)) {
        void pushFleetRecord(coll, stored, message)
        return id
      }
      if (message !== '') notify(message ?? (rec.id ? 'Saved' : 'Added'))
      return id
    },
    deleteRecord(coll: string, id: number) {
      if (session?.apiId && isFleetRecord(coll)) {
        const row = (dataRef.current.records[coll] ?? []).find((item) => item.id === id)
        const apiId = row && typeof row.apiId === 'string' ? row.apiId : ''
        if (apiId && fleetReady.current) {
          void deleteFleetRecord(coll, apiId).catch((error) => {
            notify(error instanceof Error ? error.message : 'Couldn’t delete that', 'error')
            void reloadFleet()
          })
        }
      }
      if (isBrandCollection(coll)) {
        const owner = dataRef.current.records[coll]?.find((row) => row.id === id)?.brand
        dataRef.current = { ...dataRef.current, records: { ...dataRef.current.records, [coll]: (dataRef.current.records[coll] ?? []).filter((row) => row.id !== id) } }
        if (session?.apiId && isBrand(owner) && contentReady.current.has(owner)) {
          const key = `${coll}:${id}`
          const prev = contentTails.current.get(key) ?? Promise.resolve()
          contentTails.current.set(
            key,
            prev.then(() => deleteBrandRow(owner, coll, id).then(
              () => undefined,
              (error) => notify(error instanceof Error ? error.message : 'Couldn’t delete that', 'error'),
            )),
          )
        }
      }
      const quoteRef = coll === 'quotations' ? String((dataRef.current.records.quotations ?? []).find((row) => row.id === id)?.ref ?? '') : ''
      patch((d) => {
        const records = { ...d.records, [coll]: (d.records[coll] ?? []).filter((r) => r.id !== id) }
        if (quoteRef) {
          records.quotationVersions = (records.quotationVersions ?? []).filter((row) => String(row.quoteRef) !== quoteRef)
          records.quotationEvents = (records.quotationEvents ?? []).filter((row) => String(row.quoteRef) !== quoteRef)
        }
        return { records }
      })
      if (isLeadCollection(coll)) {
        dataRef.current = { ...dataRef.current, records: { ...dataRef.current.records, [coll]: (dataRef.current.records[coll] ?? []).filter((row) => row.id !== id) } }
        if (leadReady.current && session?.apiId && leadIds.current[coll].has(id)) {
          leadIds.current[coll].delete(id)
          void deleteLeadRow(coll, id).catch((error) => notify(error instanceof Error ? error.message : 'Couldn’t delete that lead'))
        }
      }
      if (isQuoteCollection(coll)) {
        const records = { ...dataRef.current.records, [coll]: (dataRef.current.records[coll] ?? []).filter((row) => row.id !== id) }
        if (quoteRef) {
          for (const name of ['quotationVersions', 'quotationEvents'] as const) {
            for (const row of records[name] ?? []) if (String(row.quoteRef) === quoteRef) quoteIds.current[name].delete(row.id)
            records[name] = (records[name] ?? []).filter((row) => String(row.quoteRef) !== quoteRef)
          }
        }
        dataRef.current = { ...dataRef.current, records }
        if (quoteReady.current && session?.apiId && quoteIds.current[coll].has(id)) {
          quoteIds.current[coll].delete(id)
          void deleteQuoteRow(coll, id).catch((error) => notify(error instanceof Error ? error.message : 'Couldn’t delete that quotation'))
        }
      }
      notify('Deleted')
    },
    saveForm(key: string, values: Record<string, Val>, message = 'Settings saved') {
      if (isBrandForm(key)) {
        // Each brand keeps its own settings; with All brands picked, the change goes to every brand
        const targets = brandRef.current === 'all' ? allowedRef.current : [brandRef.current]
        const copies = Object.fromEntries(targets.map((b) => [brandFormKey(key, b), values]))
        dataRef.current = { ...dataRef.current, forms: { ...dataRef.current.forms, ...copies } }
        patch((d) => ({ forms: { ...d.forms, ...copies } }))
        if (session?.apiId) {
          const offline = targets.filter((b) => !contentReady.current.has(b))
          if (offline.length) notify(`${offline.map((b) => BRAND_LABEL[b]).join(', ')} isn’t connected, so it was saved on this device only`, 'error')
          for (const b of targets.filter((t) => contentReady.current.has(t))) {
            void saveBrandForm(b, key, values).catch((error) => notify(error instanceof Error ? error.message : 'Couldn’t save those settings', 'error'))
          }
          if (offline.length) return
        }
        notify(targets.length > 1 ? `${message} for all brands` : `${message} for ${BRAND_LABEL[targets[0]]}`)
        return
      }
      patch((d) => ({ forms: { ...d.forms, [key]: values } }))
      if (key === 'quotations' && session?.apiId) {
        dataRef.current = { ...dataRef.current, forms: { ...dataRef.current.forms, quotations: values } }
        void saveQuoteSettings(values)
          .then(() => notify(message))
          .catch((error) => notify(error instanceof Error ? error.message : 'Couldn’t save quotation settings', 'error'))
        return
      }
      if (key === 'leads') {
        dataRef.current = { ...dataRef.current, forms: { ...dataRef.current.forms, leads: values } }
        if (session?.apiId && leadReady.current) void saveLeadSettings(values).catch((error) => notify(error instanceof Error ? error.message : 'Couldn’t save lead settings'))
      }
      notify(message)
    },
    /**
     * Turns a quotation or enquiry into a booking, adding the customer when new.
     * Pass `fromLead` when converting a lead: the server adds that customer itself when the lead is
     * marked Won, so sending one from here too could add the person twice.
     */
    convertToBooking(src: { name: string; email: string; phone: string; pickup: string; dropoff: string; pickupAt: string; classId: string; fare: number; passengers?: number; notes?: string }, opts: { fromLead?: boolean; quoteId?: number; handover?: Booking['handover']; ref?: string; id?: number } = {}) {
      const id = opts.id ?? nextId(data.bookings)
      // A new customer is added before the booking that points at it
      const email = src.email.trim().toLowerCase()
      if (email && !dataRef.current.customers.some((c) => c.email.toLowerCase() === email)) {
        const custId = freshCustomerId()
        rememberCustomer({ id: custId, name: src.name, email: src.email, phone: src.phone, brand: 'pt', accountId: null, createdAt: iso(Date.now()), notes: '', priority: 'Normal', flag: '', pending: session?.apiId ? true : undefined })
        if (!opts.fromLead) pushCustomer(custId)
      }
      setData((d) => {
        let customers = d.customers
        let cust = d.customers.find((c) => c.email.toLowerCase() === src.email.toLowerCase())
        if (!cust) {
          cust = { id: nextId(d.customers), name: src.name, email: src.email, phone: src.phone, brand: 'pt', accountId: null, createdAt: iso(Date.now()), notes: '' }
          customers = [cust, ...d.customers]
        }
        const cls = d.classes.find((c) => c.id === src.classId) ?? d.classes[0]
        const airport = /heathrow|gatwick|stansted|luton|city airport/i.test(src.pickup + src.dropoff)
        const b: Booking = {
          id, ref: `${settingsFor(d, brandRef.current).refPrefix}-${10240 + id}`, brand: cust.brand, customerId: cust.id, createdAt: iso(Date.now()), pickupAt: src.pickupAt,
          service: airport ? 'Airport transfer' : 'Point to point', pickup: src.pickup, dropoff: src.dropoff, meetGreet: false, miles: 0, classId: cls.id,
          passengers: Math.min(src.passengers ?? 1, cls.passengers), luggage: 1, fare: src.fare, status: 'Confirmed', driverId: null, vehicleId: null, payment: 'Card', paid: 'Unpaid', notes: src.notes ?? '',
          handover: opts.handover, quoteId: opts.quoteId,
        }
        b.ref = opts.ref || b.ref
        return { ...d, customers, bookings: [b, ...d.bookings] }
      })
      notify('Booking created')
      return opts.ref || `${settingsFor(dataRef.current, brandRef.current).refPrefix}-${10240 + id}`
    },
    /**
     * Turns an accepted sales quotation into an office booking.
     * The server records it as commercially confirmed. Operations mark it ready afterwards.
     */
    async convertAcceptedQuote(quoteId: number, src: { name: string; email: string; phone: string; pickup: string; dropoff: string; pickupAt: string; classId: string; fare: number; passengers?: number; notes?: string }) {
      const id = nextId(dataRef.current.bookings)
      const ref = `${settingsFor(dataRef.current, brandRef.current).refPrefix}-${10240 + id}`
      let used = ref
      let opportunityRef = ''
      if (session?.apiId) {
        const saved = await convertSalesQuote(quoteId, ref)
        used = String(saved.bookingRef || ref)
        opportunityRef = String(saved.opportunityRef ?? '')
      }
      const booked = this.convertToBooking(src, { fromLead: true, quoteId, handover: 'Commercially confirmed', ref: used, id })
      setData((d) => {
        const quotations = (d.records.quotations ?? []).map((q) => (q.id === quoteId ? { ...q, status: 'Converted', handover: 'Commercially confirmed', bookingRef: used, ...(opportunityRef ? { opportunityRef } : {}) } : q))
        const next = { ...d, records: { ...d.records, quotations } }
        dataRef.current = next
        return next
      })
      if (session?.apiId) void loadCustomers(true)
      return booked
    },
    async markBookingReady(bookingId: number) {
      const booking = dataRef.current.bookings.find((b) => b.id === bookingId)
      if (!booking || booking.handover === 'Operationally ready') return
      if (booking.handover !== 'Commercially confirmed') {
        notify('Sales have to confirm the booking before operations can take it.', 'error')
        return
      }
      if (booking.quoteId && session?.apiId) await markQuoteReady(booking.quoteId)
      setData((d) => {
        const bookings = d.bookings.map((b) => (b.id === bookingId ? { ...b, handover: 'Operationally ready' as const } : b))
        const quotations = (d.records.quotations ?? []).map((q) => (booking.quoteId && q.id === booking.quoteId ? { ...q, handover: 'Operationally ready' } : q))
        const next = { ...d, bookings, records: { ...d.records, quotations } }
        dataRef.current = next
        return next
      })
      notify('Operationally ready')
    },
    updateProfile(x: Admin) {
      patch((d) => ({ admins: d.admins.map((a) => (a.id === x.id ? x : a)) }))
      notify('Profile updated')
    },
    resetData() {
      const seed = makeSeed()
      if (officeRef.current) seed.forms = { ...seed.forms, roles: catalogToMap(officeRef.current) }
      const saved = leadBundle.current
      const quotes = quoteBundle.current
      if (saved || quotes) {
        seed.records = {
          ...seed.records,
          ...(saved ? { leads: saved.leads, leadSources: saved.sources, leadActivities: saved.activities, leadEvents: saved.events, leadRecords: saved.records ?? [] } : {}),
          ...(quotes ? { quotations: quotes.quotations, quotationVersions: quotes.versions, quotationEvents: quotes.events, quotationOffers: quotes.offers ?? [], quotationFollowUps: quotes.followUps ?? [] } : {}),
        }
        if (saved) seed.forms = { ...seed.forms, leads: saved.settings }
        if (quotes?.settings) seed.forms = { ...seed.forms, quotations: { ...seed.forms.quotations, ...quotes.settings } }
      }
      if (customerBundle.current) seed.customers = mergeCustomers(seed.customers, customerBundle.current, seed.accounts, seed.bookings.map((b) => b.customerId))
      if (fleetSnap.current) {
        const fleet = overlayFleet(seed, fleetSnap.current)
        seed.classes = fleet.classes
        seed.vehicles = fleet.vehicles
        seed.records = fleet.records
      }
      // Website and SEO content stays as each brand's database has it
      if (session?.apiId && contentReady.current.size) {
        for (const coll of Object.keys(seed.records)) {
          if (!isBrandCollection(coll)) continue
          seed.records[coll] = (dataRef.current.records[coll] ?? []).filter((row) => isBrand(row.brand))
        }
        for (const [name, values] of Object.entries(dataRef.current.forms)) if (name.includes('@')) seed.forms[name] = values
      }
      dataRef.current = seed
      setData(seed)
      notify('Sample data reset')
    },
  }

  const view = useMemo(() => scopeToBrand(data, brand, allowed), [data, brand, allowed])

  return { data: view, brand, brands: allowed, session, staff, authReady, office, officeReady, officeError, actions, toast, storageFull, notify }
}

type AdminCtx = ReturnType<typeof useAdminState>
const Ctx = createContext<AdminCtx | null>(null)

export function AdminProvider({ children }: { children: ReactNode }) {
  const value = useAdminState()
  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4">
        <AnimatePresence>
          {value.toast && (
            <motion.div
              key={value.toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={spring}
              className="flex items-center gap-2 rounded-full bg-[var(--raised)] px-4 py-2.5 text-[13px] font-medium text-ink shadow-[var(--raised-shadow)]"
            >
              {value.toast.tone === 'error' ? <CircleAlert size={16} className="shrink-0 text-[var(--sys-red)]" /> : <CheckCircle2 size={16} className="shrink-0 text-[var(--sys-green)]" />}
              {value.toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdmin() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAdmin must be used inside AdminProvider')
  return ctx
}

/** Lookup maps for the tables. */
// eslint-disable-next-line react-refresh/only-export-components
export function useLookups() {
  const { data } = useAdmin()
  return useMemo(
    () => ({
      customer: new Map(data.customers.map((c) => [c.id, c])),
      driver: new Map(data.drivers.map((x) => [x.id, x])),
      vehicle: new Map(data.vehicles.map((x) => [x.id, x])),
      account: new Map(data.accounts.map((x) => [x.id, x])),
      cls: new Map(data.classes.map((x) => [x.id, x])),
      booking: new Map(data.bookings.map((x) => [x.id, x])),
    }),
    [data],
  )
}
