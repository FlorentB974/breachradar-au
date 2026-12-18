import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const address = 'check+tag@example.invalid'
const noMatch = {
  BreachesSummary: { site: '' },
  BreachMetrics: null,
  ExposedBreaches: null,
  ExposedPastes: null,
  PasteMetrics: null,
  PastesSummary: { cnt: 0, domain: '', tmpstmp: '' },
}
const example = {
  breach: 'Example-AU',
  domain: 'example.com.AU',
  searchable: 'Yes',
  password_risk: 'easytocrack',
  xposed_data: 'Email addresses; Passwords;Passwords;',
  xposed_date: '2024',
  references: 'https://untrusted.invalid',
  logo: 'https://untrusted.invalid/logo.png',
}
const matches = (...rows: unknown[]) => ({
  BreachesSummary: { site: 'Example-AU' },
  ExposedBreaches: { breaches_details: rows },
  BreachMetrics: { risk: [{ risk_label: 'Moderate', risk_score: 5 }] },
})

const fetchMock = vi.fn<typeof fetch>()
let xon: typeof import('../src/xon')

beforeEach(async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock.mockReset())
  vi.resetModules() // Start a fresh page with no previous requests.
  xon = await import('../src/xon')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('public email checks', () => {
  it('flags explicitly unverified entries without inferring any Australian location from the name', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        matches({
          breach: 'ExampleAustralia',
          verified: 'No',
          searchable: 'Yes',
          domain: 'example.invalid',
        }),
      ),
    )
    expect(await xon.checkExposure(address)).toMatchObject({
      status: 'found',
      breaches: [{ unverified: true, australian: false }],
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('rejects malformed addresses locally', async () => {
    const invalid = [
      '',
      'user',
      'two@@example.invalid',
      'a b@example.invalid',
      'x@y',
      'a@-example.invalid',
      'a@example-.invalid',
      'a..b@example.invalid',
      'a@a.com,b@b.com',
      '.a@example.invalid',
      'a.@example.invalid',
      'a?token@example.invalid',
      'a'.repeat(65) + '@example.invalid',
    ]
    for (const value of invalid) {
      expect(xon.validateEmail(value)).toBe(false)
      expect(await xon.checkExposure(value)).toEqual({ status: 'invalid' })
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does one encoded, credential-free lookup and recognises the documented negative', async () => {
    fetchMock.mockResolvedValue(Response.json(noMatch))
    expect(await xon.checkExposure('  ' + address + ' ')).toEqual({ status: 'none' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.xposedornot.com/v1/breach-analytics?email=check%2Btag%40example.invalid',
      {
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal: expect.any(AbortSignal),
      },
    )
  })

  it('returns only display fields and links to the provider', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        ...matches({ ...example, details: address }),
        ExposedPastes: [{ text: address }],
      }),
    )
    expect(await xon.checkExposure(address)).toEqual({
      status: 'found',
      risk: 'Moderate',
      breaches: [
        {
          name: 'Example-AU',
          date: '2024',
          domain: 'example.com.au',
          australian: true,
          dataTypes: ['Email addresses', 'Passwords'],
          passwordRisk: 'Weak hash',
          passwords: true,
          url: 'https://xposedornot.com/breach/Example-AU',
        },
      ],
    })
  })

  it('keeps unknowns and rejects unsafe links, malformed dates and domain lookalikes', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        ...matches(
          {
            breach: 'Unknown / Vendor',
            domain: 'example.au.invalid',
            searchable: true,
            xposed_date: '2025-02-29',
          },
          {
            breach: 'Two',
            domain: 'https://wrong.au',
            searchable: 'Yes',
            xposed_date: '2024-02-29',
            xposed_data: 'Email addresses; Hashed passwords; <script>; check@example.invalid',
          },
        ),
        BreachMetrics: { risk: [{ risk_label: address }] },
      }),
    )
    expect(await xon.checkExposure(address)).toMatchObject({
      status: 'found',
      risk: null,
      breaches: [
        { australian: false, url: null, date: null, passwordRisk: null, passwords: false, dataTypes: [] },
        {
          australian: false,
          domain: null,
          date: '2024-02-29',
          passwords: true,
          passwordRisk: null,
          dataTypes: ['Email addresses', 'Hashed passwords'],
        },
      ],
    })
  })

  it.each([
    ['plaintext', 'Plain text'],
    ['hardtocrack', 'Strong hash'],
  ])('recognises the %s indicator even if data types are absent', async (password_risk, passwordRisk) => {
    fetchMock.mockResolvedValue(Response.json(matches({ breach: 'Demo', searchable: 'Yes', password_risk })))
    expect(await xon.checkExposure(address)).toMatchObject({ breaches: [{ passwords: true, passwordRisk }] })
  })

  it('omits hidden entries and any combined score', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        matches(
          example,
          { ...example, breach: 'Private', searchable: 'No' },
          { ...example, breach: 'Private', sensitive: 'Yes' },
          { ...example, breach: 'Private', restricted: true },
        ),
      ),
    )
    expect(await xon.checkExposure(address)).toMatchObject({
      status: 'found',
      risk: null,
      breaches: [{ name: 'Example-AU' }],
    })
  })

  it.each([
    { ...noMatch, ShieldOn: true },
    { ...noMatch, BreachesSummary: { sensitive_site: 'Private' } },
    { ExposedBreaches: { sensitive_breaches_details: [example] } },
    matches({ breach: 'Missing public flag' }),
    matches({ ...example, searchable: false }),
  ])('withholds restricted results (%#)', async (body) => {
    fetchMock.mockResolvedValue(Response.json(body))
    expect(await xon.checkExposure(address)).toEqual({ status: 'restricted' })
  })

  it.each([
    {},
    { Error: 'Not found' },
    { ...noMatch, BreachesSummary: { site: 'Example' } },
    { ...noMatch, PastesSummary: { cnt: 1 } },
    { ...noMatch, detail: 'upstream error' },
    matches(),
    matches(null),
    matches({ ...example, breach: address }),
  ])('never treats incomplete or contradictory data as a clean result (%#)', async (body) => {
    fetchMock.mockResolvedValue(Response.json(body))
    expect(await xon.checkExposure(address)).toEqual({ status: 'unexpected' })
  })

  it.each([
    [403, 'restricted'],
    [400, 'invalid'],
    [404, 'unavailable'],
    [503, 'unavailable'],
  ] as const)('does not infer a negative from HTTP %i', async (status, expected) => {
    fetchMock.mockResolvedValue(Response.json(noMatch, { status }))
    expect(await xon.checkExposure(address)).toEqual({ status: expected })
  })

  it('does not return or log upstream errors', async () => {
    const logger = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      fetchMock.mockRejectedValueOnce(new TypeError(address)).mockResolvedValueOnce(new Response('<html>'))
      expect(await xon.checkExposure(address)).toEqual({ status: 'unavailable' })
      expect(await xon.checkExposure(address)).toEqual({ status: 'unexpected' })
      expect(logger).not.toHaveBeenCalled()
    } finally {
      logger.mockRestore()
    }
  })

  it('distinguishes cancellation from timeout and clears timers', async () => {
    fetchMock.mockImplementation(
      (_, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        }),
    )
    const controller = new AbortController()
    const pending = xon.checkExposure(address, controller.signal)
    controller.abort()
    expect(await pending).toEqual({ status: 'aborted' })
    expect(await xon.checkExposure(address, controller.signal)).toEqual({ status: 'aborted' })
    const slow = xon.checkExposure(address)
    await vi.advanceTimersByTimeAsync(12_000)
    expect(await slow).toEqual({ status: 'timeout' })
    expect(vi.getTimerCount()).toBe(0)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('rate limits', () => {
  it.each([
    { header: '90', body: {}, seconds: 90 },
    { header: '', body: { detail: { retry_after: 18 } }, seconds: 18 },
    { header: '', body: {}, seconds: null },
  ])('honours 429 responses without automatic retries (%#)', async ({ header, body, seconds }) => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json(body, {
          status: 429,
          headers: header ? { 'Retry-After': header } : {},
        }),
      )
      .mockResolvedValueOnce(Response.json(noMatch))
    expect(await xon.checkExposure(address)).toEqual({ status: 'rate-limited', retryAfter: seconds })
    vi.advanceTimersByTime((seconds ?? 60) * 1000 - 10)
    expect(await xon.checkExposure(address)).toEqual({ status: 'rate-limited', retryAfter: 1 })
    vi.advanceTimersByTime(10)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(await xon.checkExposure(address)).toEqual({ status: 'none' })
  })

  it.each([
    [2, 0, 1_000],
    [25, 1_000, 3_600_000],
    [100, 150_000, 86_400_000],
  ])('limits this page to %i requests per window', async (count, step, windowMs) => {
    fetchMock.mockImplementation(async () => Response.json(noMatch))
    for (let i = 0; i < count; i++) {
      expect(await xon.checkExposure(address)).toEqual({ status: 'none' })
      vi.advanceTimersByTime(step)
    }
    const remaining = windowMs - step * count
    expect(await xon.checkExposure(address)).toEqual({ status: 'rate-limited', retryAfter: remaining / 1000 })
    expect(fetchMock).toHaveBeenCalledTimes(count)
    vi.advanceTimersByTime(remaining)
    expect(await xon.checkExposure(address)).toEqual({ status: 'none' })
  })
})
