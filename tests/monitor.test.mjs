import { test, expect, vi, afterEach } from 'vitest'
import { monitor, validateMonitor } from '../scripts/monitor.mjs'
import { validateEvents } from '../scripts/schema.mjs'
import { catalogue } from '../scripts/catalogue.mjs'
import { discoverySources } from '../scripts/discovery.mjs'

const feed = discoverySources.find((s) => s.name === 'Qantas newsroom')
const link = 'https://news.qantas.com/media-releases/2026/cyber-incident-update'
const news = '<urlset><url><loc>' + link + '</loc></url></urlset>'
const now = '2026-12-18T00:00:00.000Z'
const row = {
  id: 'example',
  organisation: 'Qantas',
  statement: 'https://news.qantas.com/media-releases/2026/security-incident',
  sources: [],
  disclosed: '2026-12-03',
}
const article = '<main>Cyber incident. ' + 'Public test text. '.repeat(10) + '</main>'
const read = async (url) => {
  if (url === feed.url) return news
  if (url === row.statement) return article
  throw Error('Offline fixture')
}
const core = {
  metrics: null,
  collection: [],
  review: { complete: true, pending: [{ id: '2026/example', hash: 'f'.repeat(64), reason: 'B' }] },
}
const run = (overrides = {}) => monitor({ core, records: [row], read, now, ...overrides })
afterEach(() => vi.restoreAllMocks())
const quiet = () => vi.spyOn(console, 'warn').mockImplementation(() => {})
test('newly published notices keep a separate impact review until acknowledged', async () => {
  quiet()
  const notice = { ...row, id: 'adb-2026-qantas', needsImpactReview: true }
  const first = await run({ records: [notice] })
  expect(first.quality.queue.impact).toBe(1)
  expect(first.review.pending).toContainEqual({ reason: 'impact', id: notice.id })
  const next = await run({ previous: first.state, records: [{ ...notice, needsImpactReview: false }] })
  expect(next.quality.queue.impact).toBe(0)
})

test('queue survives outages and feed rollover, and drops cited or dismissed links', async () => {
  quiet()
  const first = await run()
  expect(first.quality.queue).toEqual({ catalogue: 1, discovery: 1, followup: 0, metadata: 0, impact: 0 })
  expect(first.state.links[0].url).toBe(link)
  expect(JSON.stringify(first)).not.toContain('Public test text')
  const failed = {
    metrics: null,
    collection: [{ url: catalogue, error: 'Failed', success: now }],
    review: { complete: false, pending: [] },
  }
  const outage = await run({
    now: '2026-12-18T06:00:00.000Z',
    previous: first.state,
    checks: first.status,
    core: failed,
    read: async () => {
      throw Error('Offline')
    },
  })
  expect(outage.review).toEqual(first.review)
  expect(outage.status.find((s) => s.url === feed.url)).toMatchObject({
    success: now,
    error: expect.any(String),
  })
  expect(outage.quality.feeds.find((s) => s.url === feed.url)).toMatchObject({ matched: null, pending: 1 })
  expect(outage.quality.watches.failed).toBe(1)
  expect(outage.quality.unavailableStatements).toEqual([
    { id: row.id, checked: '2026-12-18T06:00:00.000Z', success: now },
  ])
  expect((await run({ core: failed })).review.complete).toBe(false)
  const rolled = await run({
    previous: first.state,
    read: async (url) => (url === feed.url ? news.replace('cyber-incident', 'new-flight') : read(url)),
  })
  expect(rolled.state.links).toEqual(first.state.links)
  expect(rolled.quality.feeds.find((s) => s.url === feed.url).matched).toBe(0)
  const recorded = await run({ previous: first.state, records: [{ ...row, sources: [{ url: link + '/' }] }] })
  expect(recorded.quality.queue.discovery).toBe(0)
  const dismissed = await run({
    previous: { ...first.state, dismissed: [first.state.links[0].id], links: [] },
  })
  expect(dismissed.quality.queue.discovery).toBe(0)
})

test('only text changes queue follow-ups, including when the next check fails', async () => {
  quiet()
  const { state } = await run()
  const update = (previous, body) =>
    run({ previous, read: async (url) => (url === row.statement ? body : read(url)) })
  const same = await update(state, '<nav>time changed</nav>' + article)
  expect(same.quality.queue.followup).toBe(0)
  const changed = await update(state, article.replace('Cyber', 'Updated cyber'))
  expect(changed.quality.queue.followup).toBe(1)
  const failed = await update(changed.state, '<html>error</html>')
  expect(failed.review.pending.find((p) => p.reason === 'followup')).toMatchObject({
    id: row.id,
    hash: changed.state.statements[0].latest,
  })
  const s = failed.state.statements[0]
  s.baseline = s.latest
  expect((await update(failed.state, article.replace('Cyber', 'Updated cyber'))).quality.queue.followup).toBe(
    0,
  )
})
test('rotating batches are bounded and prioritise previously unchecked disclosures', async () => {
  quiet()
  const records = Array.from({ length: 12 }, (_, i) => ({
    ...row,
    id: 'row-' + i,
    statement: row.statement + '-' + i,
  }))
  const first = await run({ records })
  expect(first.state.statements).toHaveLength(8)
  const second = await run({ records, previous: first.state, now: '2026-12-18T06:00:00.000Z' })
  expect(second.state.statements).toHaveLength(12)
  expect(second.quality.watches).toEqual({ monitored: 12, checked: 8, failed: 8 })
})
test('rejects forged URLs, unlinked watches and inconsistent public counts', async () => {
  quiet()
  const { state, quality } = await run()
  const validate = () => validateMonitor(state, quality, [row])
  const item = state.links[0]
  item.url = 'https://example.org/'
  expect(validate).toThrow()
  item.url = link
  state.statements[0].id = 'missing'
  expect(validate).toThrow()
  state.statements[0].id = row.id
  quality.queue.discovery++
  expect(validate).toThrow()
})
test('a shared event must cite a source and refer to two distinct reports, each in one event', () => {
  const event = {
    id: 'linked',
    reports: ['a', 'b'],
    supplier: 'Example',
    service: 'Cloud',
    source: 'https://example.org/post',
  }
  const records = [{ id: 'a' }, { id: 'b' }]
  expect(() => validateEvents([event], records)).not.toThrow()
  expect(() => validateEvents([event, { ...event, id: 'second' }], records)).toThrow()
  expect(() => validateEvents([event], records.slice(1))).toThrow()
  expect(() => validateEvents([{ ...event, source: null }], records)).toThrow()
})
