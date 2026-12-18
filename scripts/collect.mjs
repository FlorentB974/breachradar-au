import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { XMLParser } from 'fast-xml-parser'
import robotsParser from 'robots-parser'
import {
  catalogue,
  ckan,
  feeds,
  checkCatalogue,
  convert,
  eligible,
  fingerprint,
  idFor,
} from './catalogue.mjs'
import { sourceKind, supportsNotice } from './evidence.mjs'
import { validate, validateRegister } from './schema.mjs'
import { manualOnly } from './access.mjs'

const agent = 'BreachRadarAU/1.0'
const feedsLimit = 512 * 1024
const sources = [
  ['Aus Data Breaches', catalogue],
  ['OAIC dataset metadata', ckan],
  ['ACSC alerts', feeds.Alert],
  ['ACSC advisories', feeds.Advisory],
]

class SourceError extends Error {}

async function readText(response, limit) {
  if (response.status !== 200) {
    await response.body?.cancel()
    throw new SourceError('HTTP ' + response.status)
  }
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > limit) throw new SourceError('Response exceeded size limit')
    chunks.push(chunk)
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
}

// One robots check per origin. A redirect never expands the list of trusted hosts.
export function createReader(request = fetch, sleep = wait) {
  const policies = new Map()
  const get = (url) =>
    request(url, {
      headers: { 'User-Agent': agent },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    })
  return async (url, limit = 4 * 1024 * 1024) => {
    if (manualOnly(url)) throw new SourceError('Manual review only')
    const origin = new URL(url).origin
    if (!policies.has(origin)) {
      const robotsUrl = origin + '/robots.txt'
      const response = await get(robotsUrl)
      const absent = [404, 410].includes(response.status)
      if (absent) await response.body?.cancel()
      const rules = robotsParser(robotsUrl, absent ? '' : await readText(response, feedsLimit))
      policies.set(origin, { rules, last: Date.now(), paused: false })
    }
    const policy = policies.get(origin)
    if (policy.paused) throw new SourceError('Host rate limited')
    if (policy.rules.isAllowed(url, agent) === false) throw new SourceError('Excluded by robots.txt')
    const delay = Math.max(500, (policy.rules.getCrawlDelay(agent) || 0) * 1000)
    if (delay > 30_000) throw new SourceError('Crawl delay exceeds collection window')
    await sleep(Math.max(0, policy.last + delay - Date.now()))
    const response = await get(url)
    policy.last = Date.now()
    if (response.status === 429) policy.paused = true
    return readText(response, limit)
  }
}

export function parseFeed(xml, kind) {
  if (Buffer.byteLength(xml) > feedsLimit || /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml))
    throw new Error('Unsafe feed')
  const parser = new XMLParser({
    processEntities: false,
    maxNestedTags: 16,
    ignoreAttributes: true,
    parseTagValue: false,
    isArray: (_, path) => path === 'rss.channel.item',
  })
  const items = parser.parse(xml, true)?.rss?.channel?.item
  if (!Array.isArray(items) || !items.length || items.length > 250) throw new Error('Unexpected feed')
  const entries = new Map()
  for (const { title, link, pubDate } of items) {
    const prefix = 'https://www.cyber.gov.au/' + kind.toLowerCase() + '/'
    if (
      typeof title !== 'string' ||
      typeof link !== 'string' ||
      !link.startsWith(prefix) ||
      !/^[a-z0-9-]+\/?$/i.test(link.slice(prefix.length))
    )
      throw new Error('Unexpected feed item')
    // Retain the publication day in the feed's time zone, even near midnight.
    const datePart = /^[A-Z][a-z]{2}, (\d{1,2} [A-Z][a-z]{2} \d{4}) \d{2}:\d{2}:\d{2} [+-]\d{4}$/.exec(
      pubDate,
    )?.[1]
    if (!datePart || !Number.isFinite(Date.parse(pubDate))) throw new Error('Unexpected feed date')
    const date = new Date(datePart + ' 00:00:00 GMT').toISOString().slice(0, 10)
    const text = title.replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&').trim()
    entries.set(link, { title: text, date, url: link, kind })
  }
  const alerts = [...entries.values()]
  validate('alerts', alerts)
  return alerts
}

export function oaicHash(payload) {
  const data = payload.result
  if (
    payload.success !== true ||
    data?.name !== 'notifiable-data-breaches-ndb-scheme' ||
    data.organization?.name !== 'officeoftheaustralianinformationcommissioner' ||
    !data.metadata_modified ||
    !Array.isArray(data.resources) ||
    !data.resources.length
  ) {
    throw new Error('Unexpected OAIC metadata')
  }
  const resources = data.resources
    .map(({ id, hash, last_modified, url }) => {
      if (!id || !url) throw new Error('Missing OAIC resource')
      return { id, hash, last_modified, url }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
  return fingerprint([data.id, data.license_id, data.metadata_modified, resources])
}

export async function reconcile(payload, records, baseline, read, now, preview = false) {
  const incoming = checkCatalogue(payload)
  const known = new Set(records.map((r) => r.id))
  const seen = new Set()
  const pending = []
  const additions = []
  const accepted = {}
  let checks = 0
  let failed = 0
  for (const item of incoming) {
    const { id } = item
    if (typeof id !== 'string' || id.length > 180) throw new Error('Unexpected catalogue ID')
    seen.add(id)
    const hash = fingerprint(item)
    if (baseline[id] === hash) continue
    const existing = baseline[id] || known.has(idFor(item))
    if (
      !existing &&
      !preview &&
      checks < 10 &&
      Array.isArray(item.sources) &&
      typeof item.organisation === 'string' &&
      eligible(item, [...records, ...additions])
    ) {
      const url = item.sources.find((url) => {
        const kind = sourceKind(url, item.organisation)
        return item.incidentType === 'third_party' ? kind === 'Company' : kind
      })
      if (url) {
        checks++
        try {
          // Publish the minimum verified facts. Exposure, dates of occurrence and impact need review.
          const kind = sourceKind(url, item.organisation)
          const record = convert(
            {
              ...item,
              occurred: null,
              affectedBest: null,
              dataTypes: [],
              status: 'unknown',
              incidentType: 'unknown',
            },
            'Unknown',
            [url],
            now,
          )
          record.sources[0].kind = kind
          record.sources[0].title = 'Primary incident notice'
          record.sources[1].title = 'Aus Data Breaches catalogue entry'
          record.needsImpactReview = true
          if (kind === 'Company') record.statement = url
          record.summary =
            'A public notice reports a cyber incident involving ' +
            record.organisation +
            '. The extent of personal information exposure has yet to be verified.'
          validate('incident', record)
          if (!supportsNotice(await read(url), item)) throw new Error('Evidence requires review')
          if (item.incidentType === 'third_party') record.type = 'Supply chain'
          additions.push(record)
          accepted[id] = hash
          continue
        } catch {
          failed++
          console.warn('Primary evidence requires review for ' + id)
        }
      }
    }
    pending.push({ id, hash, reason: existing ? 'changed' : item.confidence })
  }
  for (const id of Object.keys(baseline)) {
    if (id !== 'oaic' && !seen.has(id)) pending.push({ id, reason: 'missing' })
  }
  if (additions.length) validateRegister([...records, ...additions])
  return {
    additions,
    accepted,
    pending,
    metrics: { entries: incoming.length, checked: checks, failed, published: additions.length },
  }
}

export async function collect({
  records,
  baseline,
  alerts,
  previous,
  preview = false,
  read = createReader(),
}) {
  validate('fingerprints', baseline)
  const collection = []
  const pending = []
  let additions = []
  let accepted = {}
  let metrics = null
  let complete = true
  for (const [name, url] of sources) {
    const checked = new Date().toISOString()
    const status = {
      name,
      url,
      checked,
      success: previous.find((r) => r.url === url)?.success ?? null,
      error: null,
    }
    try {
      if (url === catalogue) {
        const result = await reconcile(JSON.parse(await read(url)), records, baseline, read, checked, preview)
        metrics = result.metrics
        additions = result.additions
        accepted = result.accepted
        pending.push(...result.pending)
      } else if (url === ckan) {
        const hash = oaicHash(JSON.parse(await read(url)))
        if (baseline.oaic !== hash) pending.push({ id: 'oaic', hash, reason: 'metadata' })
      } else {
        const kind = url === feeds.Alert ? 'Alert' : 'Advisory'
        const entries = parseFeed(await read(url, feedsLimit), kind)
        alerts = [...alerts.filter((a) => a.kind !== kind), ...entries]
      }
      status.success = checked
    } catch (err) {
      if (url === ckan || url === catalogue) complete = false
      status.error =
        err instanceof SourceError
          ? err.message
          : err?.name === 'TimeoutError'
            ? 'Timed out'
            : 'Fetch or validation failed'
      console.warn(name + ' — ' + status.error + '. Previous data retained.')
    }
    collection.push(status)
  }
  alerts = [...alerts].sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url))
  validate('alerts', alerts)
  validate('collection', collection)
  const review = { complete, pending: pending.sort((a, b) => a.id.localeCompare(b.id)) }
  return { alerts, collection, additions, accepted, review, metrics }
}

if (import.meta.main) {
  const preview = process.argv.includes('--preview')
  const path = (name) => 'src/data/' + name + '.json'
  const load = (file) => JSON.parse(readFileSync(file, 'utf8'))
  const optional = (name) => (existsSync(path(name)) ? load(path(name)) : [])
  const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
  const baseline = load('scripts/fingerprints.json')
  const current = load(path('catalogue'))
  const records = [
    ...(preview ? optional('history') : load(path('history'))),
    ...load(path('recent')),
    ...current,
  ]
  validateRegister(records)
  const read = createReader()
  const core = await collect({
    read,
    records,
    baseline,
    alerts: optional('alerts'),
    previous: optional('collection'),
    preview,
  })
  const { alerts, collection, additions, accepted } = core
  const { monitor } = await import('./monitor.mjs')
  const previous = existsSync('scripts/monitor.json') ? load('scripts/monitor.json') : undefined
  const { state, review, quality, status } = await monitor({
    core,
    records: [...additions, ...records],
    previous,
    checks: optional('collection'),
    read,
  })
  if (!preview) {
    save('scripts/monitor.json', state)
    save(path('quality'), quality)
  }
  if (additions.length) {
    save(path('catalogue'), [...additions, ...current])
    save('scripts/fingerprints.json', { ...baseline, ...accepted })
  }
  if (!preview) {
    save(path('alerts'), alerts)
    save(path('collection'), [...collection, ...status])
  }
  save('.review.json', review)
  console.log(
    alerts.length,
    'warnings,',
    additions.length,
    'new incidents,',
    review.pending.length,
    'for review',
  )
}
