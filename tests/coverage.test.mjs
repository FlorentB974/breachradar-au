import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Results } from '../src/Checker'
import { compareCoverage, refreshCoverage, validateCoverage } from '../scripts/coverage.mjs'
import { linkedIncident, coverageStatus } from '../src/coverage'

vi.mock('../src/data/coverage.json', () => ({
  default: {
    checkedAt: '2026-12-18T00:00:00.000Z',
    unavailable: false,
    listed: [{ id: 'canva-2019', breachID: 'Canva', domain: 'canva.com', year: '2019' }],
    unlisted: ['optus-2022'],
  },
}))
const canva = {
  id: 'canva-2019',
  organisation: 'Canva',
  verification: 'Confirmed',
  incidentDate: '2019-05-24',
}
const other = { id: 'other-event', organisation: 'Canva', incidentDate: '2026-10-01' }
const absent = { id: 'optus-2022', organisation: 'Optus' }
const records = [canva, other, absent]
const item = {
  breachID: 'Canva',
  domain: 'canva.com',
  breachedDate: '2019-05-01T00:00:00+00:00',
  searchable: true,
  verified: true,
  sensitive: false,
}

describe('incident-level catalogue comparison', () => {
  it('separates the local password precaution from the provider’s unknown password field', () => {
    const breach = {
      name: 'Canva',
      date: '2019',
      domain: 'canva.com',
      passwords: false,
      dataTypes: ['Email addresses'],
    }
    const render = (row) =>
      renderToStaticMarkup(
        createElement(Results, { result: { status: 'found', breaches: [row], risk: null } }),
      )
    const markup = render(breach)
    expect(markup).toContain('#incident/canva-2019')
    expect(markup).toContain('XposedOrNot password details · Unknown')
    expect(markup).toContain('Hashed passwords')
    expect(markup).toContain('Change any affected and reused passwords')
    expect(render({ ...breach, date: '2026' })).not.toContain('#incident/')
    expect(render({ ...breach, dataTypes: ['Phone numbers', 'Loyalty card numbers'] })).toContain('SIM swap')
    expect(render({ ...breach, dataTypes: ['Loyalty card numbers'] })).not.toContain('Contact your bank')
  })
  it('retains only the reviewed keys and local IDs with no matching candidate', () => {
    const data = compareCoverage(
      [
        ...records,
        { id: 'alias', organisation: 'Company', aliases: ['Canva'] },
        { id: 'domain', organisation: 'Vendor', website: 'https://www.canva.com' },
      ],
      [{ ...item, exposureDescription: 'discard' }],
    )
    expect(data.listed).toEqual([{ id: 'canva-2019', breachID: 'Canva', domain: 'canva.com', year: '2019' }])
    expect(data.unlisted).toEqual(['optus-2022'])
    expect(JSON.stringify(data)).not.toContain('discard')
  })
  it.each([
    { searchable: false },
    { verified: false },
    { sensitive: true },
    { domain: 'canva.invalid' },
    { breachedDate: '2026-01-01' },
    { breachID: 'Canva-2026' },
  ])('does not publish an ambiguous match (%#)', (override) => {
    const data = compareCoverage([canva], [{ ...item, ...override }])
    expect(data.listed).toEqual([])
    expect(data.unlisted).toEqual([])
  })
  it('rejects hand-edited metadata, duplicate entries and unknown report IDs', () => {
    const snapshot = compareCoverage(records, [item])
    for (const change of [
      { unlisted: ['missing'] },
      { unlisted: ['canva-2019'] },
      { listed: snapshot.listed.concat(snapshot.listed) },
      { listed: [{ ...snapshot.listed[0], year: '2026' }] },
      { checkedAt: 'never' },
      { raw: [] },
    ])
      expect(() => validateCoverage({ ...snapshot, ...change }, records)).toThrow()
  })
  it('issues one public API request and keeps the previous timestamp on rate limiting or malformed data', async () => {
    const rows = [
      item,
      ...Array.from({ length: 750 }, (_, i) => ({ ...item, breachID: 'test' + i, domain: 'dummy.invalid' })),
    ]
    const request = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ exposedBreaches: rows }))
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(Response.json({ exposedBreaches: [item] }))
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const fresh = await refreshCoverage(records, null, request)
      expect(request).toHaveBeenCalledTimes(1)
      expect(request).toHaveBeenCalledWith(
        'https://api.xposedornot.com/v1/breaches',
        expect.objectContaining({
          redirect: 'error',
          credentials: 'omit',
        }),
      )
      expect(fresh.unavailable).toBe(false)
      for (let i = 0; i < 2; i++)
        expect(await refreshCoverage(records, fresh, request)).toEqual({ ...fresh, unavailable: true })
      expect(request).toHaveBeenCalledTimes(3)
    } finally {
      log.mockRestore()
    }
  })
  it('links the exact public event, independently of .au and without network activity', () => {
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    try {
      const match = { name: 'Canva', date: '2019', domain: 'canva.com', passwords: false }
      expect(linkedIncident(match)?.id).toBe('canva-2019')
      expect(linkedIncident(match)?.data).toContain('Hashed passwords')
      for (const changes of [
        { domain: null },
        { name: 'Canvas' },
        { domain: 'canva.invalid' },
        { unverified: true },
        { date: null },
        { date: '2026' },
      ])
        expect(linkedIncident({ ...match, ...changes })).toBeUndefined()
      expect(coverageStatus(canva)).toBe('listed')
      expect(coverageStatus(other)).toBe('unknown')
      expect(coverageStatus(absent)).toBe('unlisted')
      expect(request).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
