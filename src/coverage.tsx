import data from './data/coverage.json'
import { incidents, displayDate, type Incident } from './register'
import { External } from './ui'
import type { Breach } from './xon'

type Mapping = { id: string; breachID: string; domain: string; year: string }
const listings: Mapping[] = data.listed
const linked = new Map(listings.map((item) => [item.id, item]))
const noCandidate = new Set<string>(data.unlisted)
export const checkedAt: string | null = data.checkedAt

export function coverageStatus(row: Incident): 'listed' | 'unlisted' | 'unknown' {
  if (data.unavailable || !checkedAt) return 'unknown'
  if (linked.has(row.id)) return 'listed'
  return noCandidate.has(row.id) ? 'unlisted' : 'unknown'
}

// Link only independently reviewed events. Aliases, suffixes and partial names are insufficient.
export function linkedIncident(breach: Breach): Incident | undefined {
  if (data.unavailable || breach.unverified || !breach.domain || !breach.date) return
  const domain = breach.domain.replace(/^www\./, '')
  const year = breach.date.slice(0, 4)
  const item = listings.find(
    (entry) => entry.breachID === breach.name && entry.year === year && entry.domain === domain,
  )
  return item && incidents.find((row) => row.id === item.id)
}

export function IncidentCoverage({ row }: { row: Incident }) {
  const status = coverageStatus(row)
  const match = status === 'listed' && linked.get(row.id)
  const url = match ? 'https://xposedornot.com/breach/' + match.breachID : 'https://xposedornot.com/xposed'
  return (
    <p className="note">
      <strong>Email check coverage</strong> · <External href={url}>XposedOrNot</External>{' '}
      {data.unavailable
        ? 'catalogue check unavailable.'
        : status === 'listed'
          ? 'listed this incident for public search. A listing cannot tell you whether your address was included.'
          : status === 'unlisted'
            ? 'had no listing we could find under this organisation’s name, aliases or known domain. An email check may miss this incident.'
            : 'coverage is unverified for this incident. Check the original disclosure for guidance.'}
      {checkedAt && ' Last successful catalogue check on ' + displayDate(checkedAt) + '.'}
    </p>
  )
}
