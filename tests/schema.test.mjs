import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { occurrenceDate, eligible } from '../scripts/catalogue.mjs'
import { validate, validateRegister } from '../scripts/schema.mjs'
const record = JSON.parse(readFileSync('src/data/history.json'))[0]
it('rejects impossible chronology, contradictory claims and repeats', () => {
  for (const update of [
    { incidentDate: '2023-12-25', disclosed: '2023-12-24' },
    { incidentDate: '2023-12-25', discovered: '2023-12-24' },
    { incidentDate: '2023-02-29' },
    { incidentDate: '2023-13' },
    { verification: 'Suspected', exposure: 'Confirmed' },
    { affected: 100, australians: 200 },
  ])
    expect(() => validate('incident', { ...record, ...update })).toThrow()
  expect(() => validateRegister([record, record])).toThrow('Duplicate')
})
it('accepts reduced occurrence precision and requires review of first-day report dates', () => {
  expect(occurrenceDate('2020-01-01')).toEqual('2020')
  expect(occurrenceDate('2020-08-01')).toEqual('2020-08')
  expect(occurrenceDate('2020-08-12')).toEqual('2020-08-12')
  for (const incidentDate of ['2020', '2020-08', null])
    validate('incident', { ...record, incidentDate, discovered: null })
  expect(
    eligible(
      { confidence: 'A', disclosed: '2020-08-01', sources: ['https://www.apra.gov.au/news/article'] },
      [],
    ),
  ).toBe(false)
})
it('blocks personal addresses, markup and insecure source URLs', () => {
  for (const update of [
    { summary: 'Avoid test@example.invalid' },
    { website: 'http://example.invalid/' },
    { summary: '<img src="forbidden">' },
    { sources: [{ ...record.sources[0], url: 'javascript:void(0)' }] },
  ])
    expect(() => validate('incident', { ...record, ...update })).toThrow()
})
