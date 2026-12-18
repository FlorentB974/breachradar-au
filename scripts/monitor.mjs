import { createHash } from 'node:crypto'
import { catalogue, ckan } from './catalogue.mjs'
import { discoverySources, isDiscoveryLink } from './discovery.mjs'
import { sourceKind, disclosureText } from './evidence.mjs'
import { validate } from './schema.mjs'

const digest = (text) => createHash('sha256').update(text).digest('hex')
const key = (url) => url.split(/[?#]/, 1)[0].replace('https://www.', 'https://').replace(/\/$/, '')
const linkId = (url) => 'link-' + digest(url)
const changed = (s) => s.latest && s.latest !== s.baseline
export const unavailableStatements = (statements) =>
  statements
    .filter((s) => s.checked !== s.success)
    .map(({ id, checked, success }) => ({ id, checked, success }))
function queueCounts(state, records) {
  const metadata = state.core.filter((item) => item.reason === 'metadata').length
  return {
    catalogue: state.core.length - metadata,
    discovery: state.links.length,
    followup: state.statements.filter(changed).length,
    impact: records.filter((r) => r.needsImpactReview).length,
    metadata,
  }
}
export function validateMonitor(state, quality, records) {
  validate('monitor', state)
  validate('quality', quality)
  const unavailable = unavailableStatements(state.statements)
  if (
    unavailable.length !== quality.unavailableStatements.length ||
    unavailable.some(
      ({ id, checked, success }) =>
        !quality.unavailableStatements.some(
          (item) => item.id === id && item.checked === checked && item.success === success,
        ),
    )
  )
    throw Error('Incorrect statement availability')
  const links = new Set(state.dismissed)
  for (const item of state.links) {
    if (!isDiscoveryLink(item.source, item.url) || item.id !== linkId(item.url) || links.has(item.id))
      throw Error('Unrecognised or duplicate review URL')
    links.add(item.id)
  }
  const statements = new Set()
  for (const s of state.statements) {
    const record = records.find((r) => r.id === s.id)
    if (
      !record ||
      statements.has(s.id) ||
      !sourceKind(s.url, record.organisation) ||
      (s.url !== record.statement && !record.sources.some((ref) => ref.url === s.url)) ||
      !!s.baseline !== !!s.latest ||
      !!s.success !== !!s.latest
    )
      throw Error('Invalid statement watch ' + s.id)
    statements.add(s.id)
  }
  for (const [name, n] of Object.entries(queueCounts(state, records)))
    if (quality.queue[name] !== n) throw Error('Incorrect queue size')
  if (
    quality.feeds.length !== discoverySources.length ||
    discoverySources.some(
      (source) =>
        !quality.feeds.some(
          (f) =>
            f.url === source.url &&
            f.kind === source.kind &&
            f.pending === state.links.filter((l) => l.source === source.url).length,
        ),
    )
  )
    throw Error('Incorrect discovery summary')
}

// Prioritise pages never checked, then rotate by last attempt so blocked sites cannot starve others.
async function watch(records, previous, read, now) {
  const cutoff = new Date(Date.parse(now) - 365 * 86400000).toISOString().slice(0, 10)
  const eligible = []
  for (const row of records) {
    const old = previous.find((s) => s.id === row.id)
    if (row.disclosed < cutoff && !(old && changed(old))) continue
    const url = [row.statement, ...row.sources.map((s) => s.url)].find(
      (u) => u && sourceKind(u, row.organisation),
    )
    if (!url) continue
    eligible.push(
      old?.url === url
        ? { ...old }
        : { id: row.id, url, checked: '', success: null, baseline: null, latest: null },
    )
  }
  eligible.sort((a, b) => a.checked.localeCompare(b.checked) || a.id.localeCompare(b.id))
  const batch = eligible.slice(0, 8)
  let failed = 0
  for (const s of batch) {
    s.checked = now
    try {
      const text = disclosureText(await read(s.url))
      if (
        text.length < 100 ||
        !/breach|unauthori[sz]ed|cyber|security incident|ransomware|data incident/i.test(text)
      )
        throw Error('No incident text')
      s.latest = digest(text)
      s.baseline ??= s.latest
      s.success = now
    } catch {
      failed++
    }
  }
  return {
    statements: eligible.filter((s) => s.checked).sort((a, b) => a.id.localeCompare(b.id)),
    watches: { monitored: eligible.length, checked: batch.length, failed },
  }
}

export async function monitor({
  core,
  records,
  read,
  previous,
  checks = [],
  now = new Date().toISOString(),
}) {
  if (previous) validate('monitor', previous)
  const dismissed = previous?.dismissed ?? []
  const registered = new Set(
    records
      .flatMap((r) => [r.statement, ...r.sources.map((s) => s.url)])
      .filter(Boolean)
      .map(key),
  )
  const links = new Map()
  const retain = (item) => {
    if (!isDiscoveryLink(item.source, item.url) || item.id !== linkId(item.url))
      throw Error('Invalid discovery item')
    if (!registered.has(key(item.url)) && !dismissed.includes(item.id)) links.set(key(item.url), item)
  }
  for (const item of previous?.links ?? []) retain(item)
  const status = [],
    feeds = []
  for (const feed of discoverySources) {
    const { url, name, kind } = feed
    let success = checks.find((c) => c.url === url)?.success ?? null
    let matched = null,
      error = null
    try {
      const found = await feed.scan(read)
      for (const item of found) retain({ ...item, id: linkId(item.url), source: url, reason: 'discovery' })
      matched = found.length
      success = now
    } catch {
      error = 'Fetch or validation failed'
      console.warn(name + ' unavailable. Previous candidates retained.')
    }
    status.push({ name, url, checked: now, success, error })
    feeds.push({ url, kind, matched, pending: [...links.values()].filter((l) => l.source === url).length })
  }
  const { statements, watches } = await watch(records, previous?.statements ?? [], read, now)
  // Retain the last good queue from a failed source while allowing other queues to advance.
  const pending = [...core.review.pending]
  let complete = true
  for (const source of core.collection.filter((s) => s.error && (s.url === catalogue || s.url === ckan))) {
    if (!previous || !source.success) complete = false
    else pending.push(...previous.core.filter((item) => (item.id === 'oaic') === (source.url === ckan)))
  }
  const state = {
    dismissed,
    core: pending.sort((a, b) => a.id.localeCompare(b.id)),
    links: [...links.values()].sort((a, b) => a.url.localeCompare(b.url)),
    statements,
  }
  const review = {
    complete,
    pending: [
      ...state.core,
      ...records.filter((r) => r.needsImpactReview).map((r) => ({ reason: 'impact', id: r.id })),
      ...statements.filter(changed).map((s) => ({ reason: 'followup', id: s.id, hash: s.latest })),
      ...state.links,
    ],
  }
  const quality = {
    checkedAt: now,
    catalogue: core.metrics,
    queue: queueCounts(state, records),
    watches,
    unavailableStatements: unavailableStatements(statements),
    feeds,
  }
  validate('collection', status)
  validateMonitor(state, quality, records)
  return { status, state, quality, review }
}
