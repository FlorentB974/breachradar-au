import history from './data/history.json'
import recent from './data/recent.json'
import catalogue from './data/catalogue.json'
import collection from './data/collection.json'
import events from './data/events.json'

export type Source = { title: string; publisher: string; url: string; date: string | null; kind: string }
export type Incident = {
  id: string
  organisation: string
  aliases?: string[]
  website: string | null
  industry: string
  country: string | null
  state: string | null
  states?: string[]
  type: string
  incidentDate: string | null
  discovered: string | null
  disclosed: string
  status: string
  verification: string
  exposure: string
  affected: number | null
  australians: number | null
  data: string[]
  summary: string
  actions: string[]
  statement: string | null
  sources: Source[]
  verifiedAt: string
  updatedAt: string
  credit?: { grade: string; reviewed: string }
  needsImpactReview?: boolean
}
export const repo = 'https://github.com/FlorentB974/breachradar-au'
export const ausData = 'https://ausdatabreaches.com/data/'
export const incidents: Incident[] = [...recent, ...history, ...catalogue].sort((a, b) =>
  b.disclosed.localeCompare(a.disclosed),
)
export const sharedEvents = events
const eventIndex = new Map(events.flatMap((event) => event.reports.map((id) => [id, event] as const)))
export const eventFor = (row: Incident) => eventIndex.get(row.id)
export const groupedCount = (rows: Incident[]) => new Set(rows.map((row) => eventFor(row)?.id ?? row.id)).size
export const sensitiveSearch = (value: string) => /@|%(?:25)*40|＠/.test(value)

// Remove even a hand-pasted address from the current history entry before rendering a shared filter.
export function cleanRoute(hash: string) {
  if (!hash.startsWith('#incidents?')) return hash
  const params = new URLSearchParams(hash.slice(hash.indexOf('?') + 1))
  let dirty = false
  for (const [key, value] of [...params]) {
    if (sensitiveSearch(key) || sensitiveSearch(value)) {
      params.delete(key)
      dirty = true
    }
  }
  return dirty ? '#incidents' + (params.size ? '?' + params : '') : hash
}
export const checks = collection as {
  name: string
  url: string
  checked: string
  success: string | null
  error: string | null
}[]
export const updated = checks.find((s) => s.url.includes('breaches.json'))?.success
export function overdue(timestamp: string | null | undefined, hours = 12, now = Date.now()) {
  return (
    !timestamp || !Number.isFinite(Date.parse(timestamp)) || now - Date.parse(timestamp) > hours * 3600000
  )
}
export const states = ['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA']
export const regions = (r: Incident) => (r.states?.length ? r.states : r.state ? [r.state] : [])
export const number = (n: number | null) => (n == null ? 'Not reported' : n.toLocaleString('en-AU'))
export function displayDate(value: string | null | undefined, withTime = false) {
  if (!value) return 'Unknown'
  if (value.length === 4) return value
  return new Date(value).toLocaleString('en-AU', {
    timeZone: withTime ? 'Australia/Sydney' : 'UTC',
    day: value.length === 7 ? undefined : 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' } : {}),
  })
}
export function isoToday(date = new Date()) {
  return date.toLocaleDateString('sv-SE', { timeZone: 'Australia/Sydney' })
}
export function startDate(today: string, period: 'month' | 'year') {
  const d = new Date(today)
  if (period === 'month') d.setUTCDate(d.getUTCDate() - 29)
  else {
    const month = d.getUTCMonth()
    d.setUTCFullYear(d.getUTCFullYear() - 1)
    if (d.getUTCMonth() === month) d.setUTCDate(d.getUTCDate() + 1)
  }
  return d.toISOString().slice(0, 10)
}
export function series(rows: Incident[], range: number, today: string) {
  const base = new Date(today)
  const year = base.getUTCFullYear()
  const month = base.getUTCMonth()
  const yearly = !range
  const first = Number(
    rows
      .map((x) => x.disclosed)
      .sort()[0]
      ?.slice(0, 4) ?? year,
  )
  return Array.from({ length: range || year - first + 1 }, (_, i) => {
    const date = yearly
      ? new Date(Date.UTC(first + i, 0, 1))
      : new Date(Date.UTC(year, month - range + i + 1, 1))
    const key = date.toISOString().slice(0, yearly ? 4 : 7)
    const label = yearly ? key : date.toLocaleDateString('en-AU', { timeZone: 'UTC', month: 'short' })
    const bucket = rows.filter((r) => r.disclosed.startsWith(key) && r.disclosed <= today)
    return {
      key,
      label,
      period: yearly ? key : label + ' ' + key.slice(0, 4),
      total: bucket.length,
      confirmed: bucket.filter((r) => r.exposure === 'Confirmed').length,
    }
  })
}
export function tally(items: string[]) {
  const counts = new Map<string, number>()
  for (const v of items) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
}
export const explore = (key: string, value: string) => '#incidents?' + new URLSearchParams({ [key]: value })
function searchKey(name: string) {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}
export function findIncidents(rows: Incident[], query: URLSearchParams) {
  const get = (key: string) => query.get(key) ?? ''
  const match = (key: string, value: string) => !get(key) || get(key) === value
  const term = get('q').trim()
  const key = searchKey(term)
  if (term && !key) return []
  const list = rows.filter((r) => {
    const event = eventFor(r)
    return (
      match('event', event?.id ?? '') &&
      (!key ||
        [r.organisation, ...(r.aliases ?? []), ...(event ? [event.supplier, event.service] : [])].some(
          (name) => searchKey(name).includes(key),
        )) &&
      match('industry', r.industry) &&
      match('type', r.type) &&
      match('verification', r.verification) &&
      match('exposure', r.exposure) &&
      (!get('state') || regions(r).includes(get('state'))) &&
      (!get('data') || r.data.includes(get('data'))) &&
      r.disclosed >= get('from') &&
      (!get('to') || r.disclosed <= get('to'))
    )
  })
  switch (get('sort')) {
    case 'oldest':
      return list.sort((a, b) => a.disclosed.localeCompare(b.disclosed))
    case 'name':
      return list.sort((a, b) => a.organisation.localeCompare(b.organisation))
    case 'people':
      return list.sort((a, b) => (b.affected ?? -1) - (a.affected ?? -1))
    default:
      return list.sort((a, b) => b.disclosed.localeCompare(a.disclosed))
  }
}
