import { existsSync, readFileSync, writeFileSync } from 'node:fs'

// Reviewed against the register's cited evidence and XposedOrNot on 18 December 2026.
// A name or domain match alone cannot establish that two disclosures concern the same event.
export const reviewed = [
  ['adobe-2013', 'Adobe', 'adobe.com', '2013'],
  ['adb-2018-myfitnesspal', 'MyFitnessPal', 'myfitnesspal.com', '2018'],
  ['canva-2019', 'Canva', 'canva.com', '2019'],
  ['adb-2020-proctoru', 'ProctorU', 'proctoru.com', '2020'],
  ['adb-2020-nitro-software', 'Nitro', 'gonitro.com', '2020'],
  ['adb-2021-oxfam-australia', 'OxfamAustralia', 'oxfam.org.au', '2021'],
  ['dymocks-2023', 'Dymocks', 'dymocks.com.au', '2023'],
  ['adb-2024-tangerine-telecom', 'Tangerine', 'tangerinetelecom.com.au', '2024'],
  ['ticketek-2024', 'Ticketek', 'ticketek.com.au', '2024'],
  ['adb-2026-doordash', 'Doordash-2026', 'doordash.com', '2026'],
].map(([id, breachID, domain, year]) => ({ id, breachID, domain, year }))

const key = (value) => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const host = (value) => value.toLowerCase().replace(/^www\./, '')
const fields = (value, names) => value && Object.keys(value).sort().join(',') === names

export function validateCoverage(snapshot, records) {
  if (
    !fields(snapshot, 'checkedAt,listed,unavailable,unlisted') ||
    typeof snapshot.unavailable !== 'boolean' ||
    !Array.isArray(snapshot.listed) ||
    !Array.isArray(snapshot.unlisted) ||
    (snapshot.checkedAt === null
      ? !snapshot.unavailable || snapshot.listed.length || snapshot.unlisted.length
      : typeof snapshot.checkedAt !== 'string' ||
        !Number.isFinite(Date.parse(snapshot.checkedAt)) ||
        new Date(snapshot.checkedAt).toISOString() !== snapshot.checkedAt ||
        Date.parse(snapshot.checkedAt) > Date.now() + 60000)
  )
    throw Error('Invalid XposedOrNot coverage snapshot')
  const remaining = new Map(records.map((row) => [row.id, row]))
  for (const entry of snapshot.listed) {
    if (!fields(entry, 'breachID,domain,id,year')) throw Error('Unexpected coverage fields')
    const row = remaining.get(entry.id)
    const approved = reviewed.find((item) => item.id === entry.id)
    if (
      !row ||
      !approved ||
      Object.keys(approved).some((k) => entry[k] !== approved[k]) ||
      row.verification !== 'Confirmed' ||
      (row.incidentDate ?? row.disclosed).slice(0, 4) !== entry.year
    )
      throw Error('Unreviewed or duplicate catalogue link')
    remaining.delete(entry.id)
  }
  for (const id of snapshot.unlisted) {
    if (!remaining.delete(id) || reviewed.some((item) => item.id === id))
      throw Error('Invalid unlisted incident')
  }
}

export function compareCoverage(records, rows) {
  const snapshot = { checkedAt: new Date().toISOString(), unavailable: false, listed: [], unlisted: [] }
  const candidates = rows.map((item) => ({
    name: key(item.breachID),
    domain: host(item.domain),
    label: key(host(item.domain).split('.')[0]),
  }))
  for (const row of records) {
    const approved = reviewed.find((mapping) => mapping.id === row.id)
    if (approved) {
      const entry = rows.find((item) => item.breachID === approved.breachID)
      if (
        entry &&
        entry.searchable === true &&
        entry.verified === true &&
        entry.sensitive === false &&
        host(entry.domain) === approved.domain &&
        entry.breachedDate.slice(0, 4) === approved.year
      )
        snapshot.listed.push(approved)
      continue
    }
    // Any ambiguity stays unknown, including a name shared with a different year's incident.
    const names = [row.organisation, ...(row.aliases ?? [])].map(key).filter(Boolean)
    const domain = row.website && host(new URL(row.website).hostname)
    const possible = candidates.some(
      (c) =>
        (domain && domain === c.domain) ||
        names.some((name) =>
          [c.name, c.label].some(
            (other) =>
              other === name ||
              (Math.min(name.length, other.length) >= 4 && (name.includes(other) || other.includes(name))),
          ),
        ),
    )
    if (names.length && !possible) snapshot.unlisted.push(row.id)
  }
  snapshot.unlisted.sort()
  validateCoverage(snapshot, records)
  return snapshot
}

// One direct request under the provider's free API terms. No crawling or raw catalogue storage.
export async function refreshCoverage(records, previous, request = fetch) {
  try {
    const response = await request('https://api.xposedornot.com/v1/breaches', {
      headers: { Accept: 'application/json', 'User-Agent': 'BreachRadarAU/1.0' },
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(15000),
    })
    if (response.status !== 200 || !response.headers.get('content-type')?.includes('application/json'))
      throw Error('Catalogue unavailable')
    const chunks = []
    let bytes = 0
    for await (const part of response.body) {
      bytes += part.length
      if (bytes > 4 * 1024 * 1024) throw Error('Oversized catalogue')
      chunks.push(part)
    }
    const rows = JSON.parse(Buffer.concat(chunks).toString('utf8')).exposedBreaches
    // The inspected catalogue had 811 entries. A partial payload must never create hundreds of negatives.
    if (
      !Array.isArray(rows) ||
      rows.length < 750 ||
      rows.length > 5000 ||
      new Set(rows.map((r) => r.breachID)).size !== rows.length ||
      rows.some(
        (r) =>
          typeof r.breachID !== 'string' ||
          !r.breachID ||
          typeof r.domain !== 'string' ||
          typeof r.breachedDate !== 'string' ||
          !/^\d{4}-/.test(r.breachedDate) ||
          ![r.searchable, r.verified, r.sensitive].every((flag) => typeof flag === 'boolean'),
      )
    )
      throw Error('Invalid catalogue')
    return compareCoverage(records, rows)
  } catch {
    console.warn('XposedOrNot catalogue check unavailable. Retaining the last successful snapshot.')
    const snapshot = { checkedAt: null, listed: [], unlisted: [], ...previous, unavailable: true }
    validateCoverage(snapshot, records)
    return snapshot
  }
}

if (import.meta.main) {
  const path = 'src/data/coverage.json'
  const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
  const records = ['history', 'recent', 'catalogue'].flatMap((k) => read('src/data/' + k + '.json'))
  const snapshot = await refreshCoverage(records, existsSync(path) ? read(path) : null)
  writeFileSync(path, JSON.stringify(snapshot, null, 2) + '\n')
  console.log(
    snapshot.listed.length,
    'reviewed catalogue links,',
    snapshot.unlisted.length,
    'without a named candidate',
  )
}
