import { describe, expect, it, vi } from 'vitest'
import { catalogue, ckan, feeds, fingerprint } from '../scripts/catalogue.mjs'
import { collect, createReader, oaicHash, parseFeed, reconcile } from '../scripts/collect.mjs'
import { supportsNotice } from '../scripts/evidence.mjs'
import { issueBody, planReview } from '../scripts/review.mjs'

const now = '2026-12-01T00:00:00Z'
const direct = 'https://www.oaic.gov.au/news/notice'
const issuer = 'https://news.qantas.com/notice/'
function row(slug, confidence = 'A') {
  const id = '2025/' + slug
  return {
    id,
    confidence,
    url: 'https://ausdatabreaches.com/breaches/' + id + '/',
    sources: [direct],
    organisation: 'Organisation ' + slug,
    incidentType: 'phishing',
    status: 'contained',
    states: [],
    occurred: null,
    disclosed: '2025-04-02',
    sector: 'health',
    dataTypes: ['email'],
    headline: 'Public notice',
    lastReviewed: '2025-04-03',
  }
}
const seed = Array.from({ length: 100 }, (_, i) => row('seed-' + i))
const baseline = Object.fromEntries(seed.map((item) => [item.id, fingerprint(item)]))
function payload(...rows) {
  return {
    publisher: 'Aus Data Breaches',
    licence: 'CC BY 4.0',
    count: 100 + rows.length,
    breaches: [...seed, ...rows],
  }
}
const metadata = {
  success: true,
  result: {
    name: 'notifiable-data-breaches-ndb-scheme',
    organization: { name: 'officeoftheaustralianinformationcommissioner' },
    metadata_modified: now,
    resources: [{ id: 'a', url: 'https://data.gov.au/a.xlsx', hash: 'first' }],
  },
}
function feed(kind, title = 'Notice') {
  return (
    '<rss><channel><item><title>' +
    title +
    '</title><link>https://www.cyber.gov.au/' +
    kind.toLowerCase() +
    '/notice</link><pubDate>Thu, 17 Dec 2026 01:00:00 +1100</pubDate>' +
    '<description>Not for storage</description></item></channel></rss>'
  )
}

describe('collection safeguards', () => {
  it('accepts a matched issuer without copying unverified counts, dates or impact', async () => {
    const item = {
      ...row('issuer'),
      organisation: 'Qantas',
      sources: [direct, issuer],
      incidentType: 'third_party',
      occurred: '2025-03-20',
      affectedBest: 10000,
      affectedBasis: 'people',
      affectedStatus: 'confirmed_by_org',
    }
    const read = vi
      .fn()
      .mockResolvedValue(
        '<main><h1>Qantas</h1><time>Published 2 Apr 2025</time>We confirmed a cyber incident at a service provider. We have no evidence of misuse.</main>',
      )
    const result = await reconcile(payload(item), [], baseline, read, now)
    expect(read).toHaveBeenCalledExactlyOnceWith(issuer)
    expect(result.additions).toMatchObject([
      {
        type: 'Supply chain',
        statement: issuer,
        exposure: 'Unknown',
        status: 'Unknown',
        affected: null,
        australians: null,
        incidentDate: null,
        data: [],
        sources: [
          { kind: 'Company', url: issuer },
          { kind: 'Research', url: item.url },
        ],
      },
    ])
    expect(result.pending).toEqual([])
  })

  it.each([
    '3 April 2025. Qantas confirmed a cyber incident.',
    'Published on 3 April 2025. Qantas confirmed a cyber incident occurred on 2 April 2025.',
    '2025-04-020. Qantas confirmed a cyber incident.',
    '102/04/2025. Qantas confirmed a cyber incident.',
    '2 April 2025. Qantas confirmed that no data breach occurred.',
    '2 April 2025. Qantas has not confirmed a cyber incident.',
    '2 April 2025. Qantas hasn&#39;t confirmed a cyber incident.',
    '2 April 2025. Qantas denied reports of a cyber incident.',
    '2 April 2025. Qantas is investigating whether a cyber incident occurred.',
    '2 April 2025. QantasLink confirmed a cyber incident.',
    '<head><title>Qantas</title></head>2 April 2025. Another company confirmed a cyber incident.',
    '<footer>2 April 2025</footer>Qantas confirmed a cyber incident.',
    '2 April 2025 ' + 'Unrelated text. '.repeat(25) + 'Qantas confirmed a cyber incident.',
  ])('rejects mismatched or ambiguous notices, case %#', (html) => {
    expect(supportsNotice(html, { ...row('issuer'), organisation: 'Qantas' })).toBe(false)
  })

  it('does not fetch issuer lookalikes, invalid hosts or another company’s notice', async () => {
    const read = vi.fn()
    const candidates = [
      'https://news.qantas.com.example.invalid/notice',
      'https://news.qantas.com@example.invalid/notice',
      'https://example.invalid/news.qantas.com/notice',
      'https://127.999.999.999/notice',
      'https://www.telstra.com.au/notice',
    ].map((url, i) => ({ ...row('fake-' + i), organisation: 'Qantas', sources: [url] }))
    const result = await reconcile(payload(...candidates), [], baseline, read, now)
    expect(result.pending).toHaveLength(candidates.length)
    expect(read).not.toHaveBeenCalled()
  })

  it('requires both an actual calendar day and supplier evidence for a third-party report', () => {
    const item = { ...row('issuer'), organisation: 'Qantas', incidentType: 'third_party' }
    const notice = '2 April 2025. Qantas reported a cyber incident.'
    expect(supportsNotice(notice, item)).toBe(false)
    expect(
      supportsNotice('29 February 2025. Qantas reported a cyber incident at a vendor.', {
        ...item,
        disclosed: '2025-02-29',
      }),
    ).toBe(false)
  })

  it('queues duplicate evidence even with tracking parameters, a fragment or a trailing slash', async () => {
    const read = vi.fn()
    const prior = {
      id: 'prior',
      organisation: 'Different name',
      sources: [{ url: direct.replace('www.', '') + '/?utm_source=media#notice' }],
    }
    const result = await reconcile(payload(row('new')), [prior], baseline, read, now)
    expect(result.pending).toMatchObject([{ id: '2025/new' }])
    expect(read).not.toHaveBeenCalled()
  })
  it('sends reports matching a known brand to review before publishing', async () => {
    const existing = {
      id: 'example',
      organisation: 'Parent company',
      aliases: ['Organisation New'],
      sources: [],
    }
    const read = vi.fn()
    const result = await reconcile(payload(row('new')), [existing], baseline, read, now)
    expect(result.additions).toEqual([])
    expect(result.pending).toMatchObject([{ id: '2025/new' }])
    expect(read).not.toHaveBeenCalled()
  })
  it('adds an eligible grade A report once with a verified direct regulator link and unknown exposure', async () => {
    const read = vi
      .fn()
      .mockResolvedValue('<h1>ORGANISATION – New</h1><p>2 April 2025. We have confirmed a data breach.</p>')
    const data = payload(row('new'), row('duplicate'), row('b', 'B'), row('c', 'C'))
    const result = await reconcile(data, [], baseline, read, now)
    expect(read).toHaveBeenCalledTimes(1)
    expect(read).toHaveBeenCalledWith(direct)
    expect(result.additions).toMatchObject([
      { id: 'adb-2025-new', exposure: 'Unknown', verification: 'Confirmed' },
    ])
    expect(result.pending.map((r) => r.id)).toEqual(['2025/duplicate', '2025/b', '2025/c'])
    const next = await reconcile(data, result.additions, { ...baseline, ...result.accepted }, read, now)
    expect(next.additions).toEqual([])
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('queues a working page that does not name the organisation in its text', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const read = async () =>
        '<script>Organisation New</script><div id="Organisation New">Another company</div>'
      const result = await reconcile(payload(row('new')), [], baseline, read, now)
      expect(result.additions).toEqual([])
      expect(result.pending).toMatchObject([{ id: '2025/new', reason: 'A' }])
    } finally {
      log.mockRestore()
    }
  })

  it('keeps updates, disappeared records and broken evidence for review', async () => {
    const read = vi.fn().mockRejectedValue(new Error('Unavailable'))
    const initial = { ...baseline, '2025/seed-0': 'a'.repeat(64), '2025/missing': 'b'.repeat(64) }
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const result = await reconcile(payload(row('new')), [], initial, read, now)
      expect(result.additions).toEqual([])
      expect(result.pending.map((p) => p.reason)).toEqual(['changed', 'A', 'missing'])
      expect(log).toHaveBeenCalledTimes(1)
    } finally {
      log.mockRestore()
    }
  })

  it('never fetches a lookalike, a redirect target or an ambiguous source', async () => {
    const read = vi.fn()
    const data = payload(
      { ...row('host'), sources: ['https://www.oaic.gov.au.example.invalid/news/page'] },
      { ...row('query'), sources: [direct + '?redirect=bad'] },
      { ...row('dot'), sources: [direct + '/../bad'] },
      { ...row('claim'), affectedStatus: 'attacker_claim' },
      { ...row('third'), incidentType: 'third_party' },
      { ...row('imprecise'), disclosed: '2025-04-01' },
    )
    expect((await reconcile(data, [], baseline, read, now)).pending).toHaveLength(6)
    expect(read).not.toHaveBeenCalled()
    const request = vi
      .fn()
      .mockResolvedValueOnce(new Response('User-agent: *\nDisallow: /private'))
      .mockResolvedValueOnce(new Response('', { status: 302 }))
    const load = createReader(request, async () => {})
    for (const url of [
      'https://announcements.asx.com.au/notice',
      'https://www.woolworthsgroup.com.au/news',
      'https://investors.afgonline.com.au/announcements',
    ]) {
      await expect(load(url)).rejects.toThrow('Manual review')
    }
    expect(request).not.toHaveBeenCalled()
    await expect(load('https://www.oaic.gov.au/private/page')).rejects.toThrow('Excluded')
    await expect(load(direct)).rejects.toThrow('302')
    expect(request).toHaveBeenCalledTimes(2)
    expect(request).toHaveBeenLastCalledWith(direct, expect.objectContaining({ redirect: 'manual' }))
  })

  it('retains only title, kind, local date and official URL', () => {
    expect(parseFeed(feed('Alert', 'A &amp; B'), 'Alert')).toEqual([
      { title: 'A & B', kind: 'Alert', date: '2026-12-17', url: 'https://www.cyber.gov.au/alert/notice' },
    ])
    for (const xml of [
      '<!DOCTYPE rss>' + feed('Alert'),
      feed('Alert').replace('cyber.gov.au', 'untrusted.invalid'),
      feed('Alert').replace('/notice', '/../bad'),
      feed('Alert', '<img/>'),
      feed('Alert').replace('Dec', 'XXX'),
      '<rss/>',
      'a'.repeat(524289),
    ])
      expect(() => parseFeed(xml, 'Alert')).toThrow()
  })

  it('keeps the most recent valid source when another succeeds and flags incomplete review data', async () => {
    const previous = [{ url: feeds.Alert, success: now }]
    const alerts = parseFeed(feed('Alert', 'Previous'), 'Alert')
    const read = async (url) =>
      ({
        [catalogue]: '{}',
        [feeds.Alert]: 'invalid',
        [feeds.Advisory]: feed('Advisory'),
        [ckan]: JSON.stringify(metadata),
      })[url]
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const result = await collect({ records: [], baseline, alerts, previous, read })
      expect(result.alerts.map((a) => a.title).sort()).toEqual(['Notice', 'Previous'])
      expect(result.collection.find((c) => c.url === feeds.Alert)).toMatchObject({
        success: now,
        error: expect.any(String),
      })
      expect(result.collection.find((c) => c.url === feeds.Advisory)).toMatchObject({
        success: expect.any(String),
        error: null,
      })
      expect(result.review).toMatchObject({
        complete: false,
        pending: [{ id: 'oaic', hash: oaicHash(metadata) }],
      })
      expect(planReview(result.review, [])).toBeNull()
      expect(log).toHaveBeenCalledTimes(2)
    } finally {
      log.mockRestore()
    }
  })
})

describe('rolling review issue', () => {
  const pending = [{ id: '2025/news', hash: 'a'.repeat(64), reason: 'C' }]
  const draft = { complete: true, pending }
  it('creates, deduplicates, updates and resolves one bot-owned issue', () => {
    const { data } = planReview(draft, [])
    const issue = { ...data, number: 7, user: { login: 'github-actions[bot]' }, state: 'open' }
    expect(planReview(draft, [issue])).toBeNull()
    expect(planReview(draft, [{ ...issue, state: 'closed' }])).toBeNull()
    expect(planReview(draft, [{ ...issue, user: { login: 'someone' } }])).toEqual({ data })
    expect(planReview(draft, [{ ...issue, body: issue.body + ' old' }])).toMatchObject({
      number: 7,
      data: { state: 'open' },
    })
    expect(planReview({ complete: true, pending: [] }, [issue])).toEqual({
      number: 7,
      data: { state: 'closed' },
    })
  })
  it('only renders fixed destinations, safe identifiers and hashes', () => {
    expect(issueBody([{ ...pending[0], headline: '@someone', url: 'https://host.invalid' }])).not.toMatch(
      /@someone|host\.invalid/,
    )
    for (const invalid of [{ id: '2025/x](url)' }, { hash: '@someone' }, { reason: 'toString' }]) {
      expect(() => issueBody([{ ...pending[0], ...invalid }])).toThrow()
    }
  })
})
