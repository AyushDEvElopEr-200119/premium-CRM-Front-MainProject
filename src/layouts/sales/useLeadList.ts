import { useMemo, useState } from 'react'
import { num, type BrandId } from '../../data/ceo'
import { ME, initialLeads, leadTabTotals, type Lead, type LeadSource, type LeadStatus } from '../../data/sales'

export type LeadTab = 'all' | 'mine' | 'unassigned'

/** All list state for Recent Leads (tabs, filters, search, sort, selection, adding). Shared by both themes. */
export function useLeadList(brand: BrandId) {
  const [leads, setLeads] = useState<Lead[]>(initialLeads)
  const [tab, setTab] = useState<LeadTab>('all')
  const [brandFilter, setBrandFilter] = useState<BrandId>('all')
  const [source, setSource] = useState<'all' | LeadSource>('all')
  const [status, setStatus] = useState<'all' | LeadStatus>('all')
  const [query, setQuery] = useState('')
  const [newestFirst, setNewestFirst] = useState(true)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [adding, setAdding] = useState(false)
  const [justAdded, setJustAdded] = useState<number | null>(null)

  const scopeBrand = brandFilter === 'all' ? brand : brandFilter

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return leads
      .filter((l) => (tab === 'mine' ? l.assignee === ME : tab === 'unassigned' ? !l.assignee : true))
      .filter((l) => scopeBrand === 'all' || l.brand === scopeBrand)
      .filter((l) => source === 'all' || l.source === source)
      .filter((l) => status === 'all' || l.status === status)
      .filter((l) => !q || [l.name, l.email, l.phone].some((f) => f.toLowerCase().includes(q)))
      .sort((a, b) => (newestFirst ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))
  }, [leads, tab, scopeBrand, source, status, query, newestFirst])

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)))
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const filtersOn = brandFilter !== 'all' || source !== 'all' || status !== 'all' || !!query
  const clearFilters = () => {
    setBrandFilter('all')
    setSource('all')
    setStatus('all')
    setQuery('')
  }

  function addLead(l: Omit<Lead, 'id'>) {
    const id = Math.max(...leads.map((x) => x.id)) + 1
    setLeads((xs) => [{ ...l, id }, ...xs])
    setJustAdded(id)
    setTab(l.assignee === ME ? 'mine' : l.assignee ? 'all' : 'unassigned')
    clearFilters()
    setNewestFirst(true)
    setTimeout(() => setJustAdded(null), 1600)
  }

  const added = leads.filter((l) => l.id > initialLeads.length)
  const totalAll = leadTabTotals.all + added.length
  const tabs: { value: LeadTab; label: string }[] = [
    { value: 'all', label: `All Leads (${num(totalAll)})` },
    { value: 'mine', label: `My Leads (${num(leadTabTotals.mine + added.filter((l) => l.assignee === ME).length)})` },
    { value: 'unassigned', label: `Unassigned (${num(leadTabTotals.unassigned + added.filter((l) => !l.assignee).length)})` },
  ]

  return {
    rows, tabs, totalAll,
    tab, setTab,
    brandFilter, setBrandFilter,
    source, setSource,
    status, setStatus,
    query, setQuery,
    newestFirst, setNewestFirst,
    selected, setSelected, allChecked, toggleAll, toggle,
    filtersOn, clearFilters,
    adding, setAdding, addLead, justAdded,
  }
}
