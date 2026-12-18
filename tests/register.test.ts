import { expect, test } from 'vitest'
import { findIncidents, incidents, isoToday, startDate, series, regions } from '../src/register'
test('Sydney date boundaries include leap years and the current day', () => {
  expect(isoToday(new Date('2026-01-01T13:30:00Z'))).toBe('2026-01-02')
  expect(startDate('2024-02-29', 'year')).toBe('2023-03-01')
  expect(startDate('2025-02-28', 'year')).toBe('2024-02-29')
  expect(startDate('2026-01-01', 'month')).toBe('2025-12-03')
})
test('filters combine and dates are inclusive', () => {
  const item = incidents.find((r) => regions(r).length && r.data.length)!
  const q = new URLSearchParams({
    q: item.organisation.toUpperCase(),
    state: regions(item)[0],
    from: item.disclosed,
    to: item.disclosed,
    data: item.data[0],
    industry: item.industry,
    type: item.type,
    verification: item.verification,
    exposure: item.exposure,
  })
  expect(findIncidents(incidents, q)).toEqual([item])
  for (const key of q.keys())
    expect(
      findIncidents(
        incidents,
        new URLSearchParams({ ...Object.fromEntries(q), [key]: key === 'to' ? '1900-01-01' : 'zzzz' }),
      ),
    ).toEqual([])
})
test('reported counts sort ahead of unknown population, without changing input', () => {
  const sorted = findIncidents(incidents, new URLSearchParams('sort=people'))
  expect(sorted.at(-1)?.affected).toBeNull()
  expect(sorted[0].affected).toBeGreaterThan(0)
  expect(incidents[0].disclosed >= incidents[1].disclosed).toBe(true)
})
test('charts use disclosure dates and distinguish exposure from incident confirmation', () => {
  const date = incidents[0].disclosed
  const all = series(incidents, 0, date)
  expect(all.reduce((n, x) => n + x.total, 0)).toBe(incidents.length)
  expect(all.reduce((n, x) => n + x.confirmed, 0)).toBe(
    incidents.filter((x) => x.exposure === 'Confirmed').length,
  )
  expect(series(incidents, 6, date)).toHaveLength(6)
  expect(incidents.some((r) => r.verification === 'Confirmed' && r.exposure !== 'Confirmed')).toBe(true)
})
