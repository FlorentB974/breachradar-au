import { expect, test } from 'vitest'
import {
  findIncidents,
  incidents,
  isoToday,
  startDate,
  series,
  regions,
  cleanRoute,
  overdue,
  groupedCount,
} from '../src/register'
test('shared links remove email-like keys and values, including repeat and encoded fields', () => {
  for (const unsafe of ['a@b.invalid', 'a%40b.invalid', 'a%2540b.invalid', 'a＠b.invalid']) {
    expect(cleanRoute('#incidents?q=keep&q=' + unsafe + '&type=Other&' + unsafe + '=value')).toBe(
      '#incidents?type=Other',
    )
  }
  expect(cleanRoute('#incidents?q=Qantas')).toBe('#incidents?q=Qantas')
})
test('supplier lookup retains separate reports and distinct events', () => {
  const group = findIncidents(incidents, new URLSearchParams({ q: 'Yotpo' }))
  expect(groupedCount(group)).toBe(1)
  expect(group.length).toBeGreaterThan(1)
  expect(
    groupedCount(findIncidents(incidents, new URLSearchParams({ q: 'Woolworths' }))),
  ).toBeGreaterThanOrEqual(2)
})
test('freshness flags overdue and missing snapshots', () => {
  const date = '2026-12-12T10:00:00Z'
  expect(overdue(date, 12, Date.parse(date) + 11 * 3600000)).toBe(false)
  expect(overdue(date, 12, Date.parse(date) + 13 * 3600000)).toBe(true)
  expect(overdue(null)).toBe(true)
})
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
test('brand names find relevant reports without merging incidents or implying additional exposure', () => {
  const reports = (q: string, extra = {}) =>
    findIncidents(incidents, new URLSearchParams({ q, from: '2026-12-01', to: '2026-12-18', ...extra }))
  for (const query of ['woolworth', 'Woolies', 'Everyday Rewards', 'everyday-rewards']) {
    expect(reports(query).map((row) => row.id)).toEqual([
      'woolworths-systems-2026',
      'woolworths-customer-database-2026',
    ])
  }
  expect(reports('everyday rewards', { exposure: 'Confirmed' })).toMatchObject([
    { id: 'woolworths-customer-database-2026', affected: null },
  ])
  expect(reports('big w')).toMatchObject([{ id: 'woolworths-systems-2026', exposure: 'Unknown' }])
  expect(reports('RipCurl').some((row) => row.organisation === 'KMD Brands')).toBe(true)
  expect(reports('JB HiFi').some((row) => row.organisation === 'JB Hi-Fi')).toBe(true)
  expect(reports('---')).toEqual([])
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
