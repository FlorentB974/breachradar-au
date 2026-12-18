import { sourceKind } from './evidence.mjs'
import { createHash } from 'node:crypto'
export const fingerprint = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const catalogue = 'https://ausdatabreaches.com/data/breaches.json'
export const ckan =
  'https://data.gov.au/data/api/3/action/package_show?id=notifiable-data-breaches-ndb-scheme'
export const feeds = {
  Alert: 'https://www.cyber.gov.au/rss/alerts',
  Advisory: 'https://www.cyber.gov.au/rss/advisories',
}
export const idFor = (x) => 'adb-' + x.id.replace('/', '-')
const sectors = {
  health: 'Healthcare',
  transport_travel: 'Transport & travel',
  legal_accounting: 'Professional services',
  energy_utilities: 'Energy & utilities',
  hospitality_entertainment: 'Hospitality',
  not_for_profit: 'Nonprofit',
  real_estate: 'Real estate',
}
const types = {
  third_party: 'Supply chain',
  phishing: 'Phishing',
  hacking: 'Unauthorised access',
  ransomware: 'Ransomware',
  insider: 'Insider',
  human_error: 'Human error',
  system_fault: 'System fault',
  credential_stuffing: 'Credential stuffing',
  lost_device: 'Lost device',
}
const categories = {
  name: 'Names',
  email: 'Email addresses',
  phone: 'Phone numbers',
  credit_card: 'Payment cards',
  address: 'Addresses',
  dob: 'Dates of birth',
  health: 'Health information',
  medicare: 'Medicare numbers',
  drivers_licence: 'Driver licences',
  loyalty: 'Loyalty data',
  bank_account: 'Bank accounts',
  financial: 'Financial information',
  employment: 'Employment information',
  passport: 'Passports',
  password: 'Passwords',
  tfn: 'Tax file numbers',
  centrelink: 'Centrelink details',
  visa: 'Visas',
}
export const regulator = (url) =>
  /^https:\/\/(?:www\.)?(?:oaic|asic|apra|accc|cyber)\.gov\.au\/[a-z0-9-]+\//i.test(url)
export const media =
  /(?:^|\.)(?:abc\.net\.au|itnews\.com\.au|cyberdaily\.au|theguardian\.com|smh\.com\.au|sbs\.com\.au|canberratimes\.com\.au|aap\.com\.au|smartcompany\.com\.au|ia\.acs\.org\.au|thenightly\.com\.au|itwire\.com|afr\.com|reuters\.com|yahoo\.com|theage\.com\.au|zdnet\.com|9news\.com\.au)$/
function label(url, grade) {
  const host = new URL(url).hostname.replace(/^www\./, '')
  const kind = regulator(url)
    ? 'Regulator'
    : host.endsWith('.gov.au')
      ? 'Government'
      : media.test(host) || grade === 'B'
        ? 'Media'
        : 'Disclosure'
  return {
    kind,
    publisher: host,
    title: kind === 'Media' ? 'Incident reporting' : 'Source document',
    date: null,
    url,
  }
}
export function checkCatalogue(payload) {
  if (
    payload.publisher !== 'Aus Data Breaches' ||
    !payload.licence?.includes('CC BY 4.0') ||
    !Array.isArray(payload.breaches) ||
    payload.count !== payload.breaches.length ||
    payload.count < 100
  )
    throw Error('Unexpected catalogue')
  const ids = new Set()
  for (const x of payload.breaches) {
    if (
      !/^20\d\d\/[a-z0-9-]+$/.test(x.id) ||
      ids.has(x.id) ||
      !['A', 'B', 'C'].includes(x.confidence) ||
      !x.sources?.length ||
      x.url !== 'https://ausdatabreaches.com/breaches/' + x.id + '/' ||
      !Array.isArray(x.states) ||
      !Array.isArray(x.dataTypes)
    )
      throw Error('Unexpected catalogue entry')
    ids.add(x.id)
  }
  return payload.breaches
}
// The upstream catalogue represents unknown days/months with the first day of the period.
export function occurrenceDate(value) {
  if (!value) return null
  if (value.endsWith('-01-01')) return value.slice(0, 4)
  if (value.endsWith('-01')) return value.slice(0, 7)
  return value
}
export function convert(x, exposure, urls, now) {
  const data = x.dataTypes.map((t) => categories[t]).filter(Boolean)
  const source = {
    kind: 'Research',
    publisher: 'Aus Data Breaches',
    title: x.headline,
    url: x.url,
    date: null,
  }
  const actions = [
    'Verify any notice using the organisation’s usual website or app. Treat unexpected calls about the incident with caution.',
  ]
  if (data.some((v) => /bank|financial|payment/i.test(v)))
    actions.push('Review recent transactions. Report unfamiliar activity to your bank immediately.')
  if (data.includes('Passwords'))
    actions.push('Change affected and reused passwords and enable multi-factor authentication.')
  if (data.some((v) => /licence|passport|Medicare|Tax file/.test(v)))
    actions.push(
      'Contact the issuing agency to discuss protection or replacement of affected identity documents.',
    )
  const type = types[x.incidentType] ?? (exposure === 'Confirmed' ? 'Data breach' : 'Other')
  const impact =
    exposure === 'Confirmed'
      ? 'Personal information was exposed.'
      : exposure === 'Possible'
        ? 'Personal information may have been involved.'
        : 'The extent of any personal data exposure is unclear.'
  const context = {
    third_party: 'The incident involved a third-party service.',
    phishing: 'The report describes phishing.',
    insider: 'The report describes misuse of internal access.',
    hacking: 'The report describes unauthorised access.',
    human_error: 'The disclosure involved human error.',
    system_fault: 'A system fault was reported.',
    ransomware: 'The organisation was affected by ransomware.',
    credential_stuffing: 'The report describes attempts to use previously compromised credentials.',
  }[x.incidentType]
  const status =
    { resolved: 'Resolved', contained: 'Contained', investigating: 'Investigating' }[x.status] ?? 'Unknown'
  const affected =
    x.affectedBasis === 'people' && ['confirmed_by_org', 'court', 'regulator'].includes(x.affectedStatus)
      ? x.affectedBest
      : null
  return {
    id: idFor(x),
    organisation: x.organisation,
    website: null,
    country: null,
    industry: sectors[x.sector] ?? x.sector[0].toUpperCase() + x.sector.slice(1),
    state: x.states.length === 1 ? x.states[0] : null,
    states: x.states,
    type,
    incidentDate: occurrenceDate(x.occurred),
    discovered: null,
    disclosed: x.disclosed,
    status,
    verification: 'Confirmed',
    exposure,
    affected,
    australians: null,
    data,
    summary: [context, impact].filter(Boolean).join(' '),
    actions,
    statement: null,
    sources: [...urls.map((url) => label(url, x.confidence)), source],
    verifiedAt: now,
    updatedAt: now,
    credit: { grade: x.confidence, reviewed: x.lastReviewed },
  }
}
export function eligible(x, records) {
  if (!Array.isArray(x.sources) || typeof x.organisation !== 'string') return false
  const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  // Treat campaign parameters, fragments and a trailing slash as the same evidence.
  const documentKey = (url) =>
    url
      .split(/[?#]/, 1)[0]
      .replace(/\/$/, '')
      .toLowerCase()
      .replace(/^https:\/\/www\./, 'https://')
  const documents = new Set(x.sources.filter((url) => typeof url === 'string').map(documentKey))
  return (
    x.confidence === 'A' &&
    typeof x.disclosed === 'string' &&
    !x.disclosed.endsWith('-01') &&
    x.sources.some((url) => sourceKind(url, x.organisation)) &&
    ['contained', 'resolved', 'investigating'].includes(x.status) &&
    x.affectedStatus !== 'attacker_claim' &&
    (x.incidentType !== 'third_party' ||
      x.sources.some((url) => sourceKind(url, x.organisation) === 'Company')) &&
    !records.some(
      (r) =>
        [r.organisation, ...(r.aliases ?? [])].some(
          (name) => key(name).includes(key(x.organisation)) || key(x.organisation).includes(key(name)),
        ) ||
        (r.statement && documents.has(documentKey(r.statement))) ||
        r.sources.some((s) => documents.has(documentKey(s.url))),
    )
  )
}
