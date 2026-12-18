import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { discoverySources } from '../scripts/discovery.mjs'
import { issueBody, planReview } from '../scripts/review.mjs'

const newsroom = discoverySources.find((feed) => feed.url === 'https://news.qantas.com/sitemap.xml')
const release = 'https://news.qantas.com/media-releases/2026/update-on-cyber-incident'
const lead = (url = release) => ({
  id: 'link-' + createHash('sha256').update(url).digest('hex'),
  reason: 'discovery',
  url,
  source: newsroom.url,
  date: null,
})
const followup = { reason: 'followup', id: 'adb-2026-example', hash: 'a'.repeat(64) }

describe('rolling review queue', () => {
  it('includes a separate impact check only for a valid structured incident ID', () => {
    expect(issueBody([{ id: 'adb-2026-example', reason: 'impact' }])).toContain('#incident/adb-2026-example')
    expect(() => issueBody([{ id: '[fake](https://host.invalid)', reason: 'impact' }])).toThrow()
  })
  it('links leads and follow-ups alongside catalogue changes without rendering arbitrary fields', () => {
    const pending = [
      { reason: 'missing', id: '2025/example' },
      { ...lead(), name: '@someone', title: 'Injected' },
      { ...followup, url: 'https://host.invalid', organisation: '@someone' },
    ]
    const { data } = planReview({ complete: true, pending }, [])
    expect(data.body).toContain('https://ausdatabreaches.com/breaches/2025/example/')
    expect(data.body).toContain('[' + newsroom.name + '](' + release + ')')
    expect(data.body).toContain(lead().id)
    expect(data.body).toContain('Undated')
    expect(data.body).toContain('https://florentb974.github.io/breachradar-au/#incident/' + followup.id)
    expect(data.body).toContain(followup.hash)
    expect(data.body).not.toMatch(/@someone|Injected|host\.invalid/)
    expect(issueBody([{ ...lead(), date: '2024-02-29' }])).toContain('2024-02-29')
  })

  it('requires the exact feed, approved path and full SHA-256 of the raw link', () => {
    for (const item of [
      { ...lead(), source: newsroom.url + '?extra' },
      { ...lead(), source: 'https://www.ag.gov.au/sitemap.xml' },
      { ...lead(), id: 'link-' + '0'.repeat(64) },
      { ...lead(), url: release + '-new' },
      lead(release + '?redirect=host.invalid'),
      lead(release + ') @someone [x](https://host.invalid'),
      lead(release.replace('qantas.com', 'qantas.com.host.invalid')),
    ])
      expect(() => issueBody([item])).toThrow()
  })

  it('accepts only real calendar days or null for lead dates', () => {
    for (const date of [undefined, '2026-02-29', '2026-13-01', '2026-01-01\n@someone', ['2026-01-01']])
      expect(() => issueBody([{ ...lead(), date }])).toThrow()
  })

  it('requires a bounded slug and lowercase SHA-256 for follow-ups', () => {
    for (const id of ['2026/example', 'abc](url)', 'abc\n@someone', 'x'.repeat(201), ['example']])
      expect(() => issueBody([{ ...followup, id }])).toThrow()
    for (const hash of [undefined, 'A'.repeat(64), 'a'.repeat(63), '@someone', [followup.hash]])
      expect(() => issueBody([{ ...followup, hash }])).toThrow()
  })

  it('validates and fingerprints even the items omitted to fit the issue limit', () => {
    const pending = Array.from({ length: 500 }, (_, i) => lead(release + '-' + i))
    const body = issueBody([...pending, followup])
    expect(Buffer.byteLength(body)).toBeLessThan(65536)
    expect(body).not.toContain(followup.id)
    expect(issueBody([...pending, { ...followup, hash: 'b'.repeat(64) }])).not.toBe(body)
    expect(() => issueBody([...pending, { ...followup, id: '@someone' }])).toThrow()
  })
})
