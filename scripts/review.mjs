import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fingerprint } from './catalogue.mjs'
import { discoverySources, isDiscoveryLink } from './discovery.mjs'

const title = 'Review public incident and regulator updates'
const marker = '<!-- breachradar-review-v1 -->'
const reasons = {
  A: 'Grade A, manual check needed',
  B: 'Grade B',
  C: 'Grade C',
  changed: 'Source changed',
  missing: 'No longer listed',
  metadata: 'OAIC dataset changed',
}

const isHash = (hash) => typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash)
const isDay = (day) =>
  typeof day === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(day) &&
  Number.isFinite(Date.parse(day)) &&
  new Date(day).toISOString().startsWith(day)

// Treat the draft as untrusted. Labels come from local configuration, never feed text.
function discoveryLine({ id, source, url, date }) {
  const feed = discoverySources.find((item) => item.url === source)
  if (
    !feed ||
    !isDiscoveryLink(feed.url, url) ||
    id !== 'link-' + createHash('sha256').update(url).digest('hex') ||
    (date !== null && !isDay(date))
  )
    throw new Error('Unexpected discovery item')
  return '- Lead · [' + feed.name + '](' + url + ') · ' + (date ?? 'Undated') + ' · ' + id
}

function reviewLine(item) {
  const { id, hash, reason } = item
  if (reason === 'discovery') return discoveryLine(item)
  if (reason === 'impact') {
    if (typeof id !== 'string' || !/^adb-20\d\d-[a-z0-9-]{1,175}$/.test(id))
      throw Error('Invalid impact review')
    return '- Review impact · [' + id + '](https://florentb974.github.io/breachradar-au/#incident/' + id + ')'
  }
  if (reason === 'followup') {
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,200}$/.test(id) || !isHash(hash))
      throw new Error('Unexpected follow-up item')
    const url = 'https://florentb974.github.io/breachradar-au/#incident/' + id
    return '- Follow-up · [' + id + '](' + url + ') · ' + hash
  }
  const oaic = id === 'oaic'
  if (
    typeof id !== 'string' ||
    (!oaic && !/^20\d\d\/[a-z0-9-]{1,175}$/.test(id)) ||
    typeof reason !== 'string' ||
    !Object.hasOwn(reasons, reason) ||
    oaic !== (reason === 'metadata') ||
    (reason !== 'missing' && !isHash(hash))
  ) {
    throw new Error('Unexpected review item')
  }
  const url = oaic
    ? 'https://data.gov.au/data/dataset/notifiable-data-breaches-ndb-scheme'
    : 'https://ausdatabreaches.com/breaches/' + id + '/'
  return '- [' + id + '](' + url + ') — ' + reasons[reason] + (reason === 'missing' ? '' : ' · ' + hash)
}

export function issueBody(pending) {
  const lines = pending.map(reviewLine)
  const kinds = new Set(pending.map((item) => item.reason))
  const portions = [
    marker,
    '## Public source review',
    'Check these items against primary evidence. Keep uncertain reports out of the register until verified.',
  ]
  if (kinds.has('impact'))
    portions.push(
      '**Impact** · Check the original disclosure, confirm which facts it supports and remove the needsImpactReview field once reviewed. Keep unsupported values unknown.',
    )
  if (kinds.has('discovery'))
    portions.push(
      '**Leads** · Verify Australian relevance, disclosure date and personal data exposure separately. Check aliases and shared providers for duplicates. Cite accepted links in the register. For a rejected lead, move its ID to `dismissed` and remove its entry from `links` in `scripts/monitor.json`.',
    )
  if (kinds.has('followup'))
    portions.push(
      '**Follow-ups** · Open the incident and check the changed statement for updates to status, exposure or affected population. After review, update the register as needed and copy the matching `latest` hash to `baseline` in `scripts/monitor.json`.',
    )
  if (kinds.has('discovery') || kinds.has('followup'))
    portions.push('Leave unresolved items pending. Run `npm run collect` and `npm run validate` after edits.')
  portions.push(
    'See docs/collection.md for the review process. Add notes as comments. Automation replaces this description.',
  )
  // Keep the body below GitHub's limit. Include a digest so changes outside the visible list still register.
  let list = ''
  for (const [i, line] of lines.entries()) {
    if (Buffer.byteLength(list) + Buffer.byteLength(line) > 60_000) {
      list += '\n' + (lines.length - i) + ' more items. Run the collector locally for the full list.'
      break
    }
    list += line + '\n'
  }
  portions.push(list, '<!-- queue-' + fingerprint(lines) + ' -->')
  return portions.join('\n\n')
}

export function planReview(draft, issues) {
  // A partial refresh must not discard existing items from the unavailable source.
  if (draft.complete !== true) return null
  const issue = issues.find(
    (item) =>
      !item.pull_request &&
      item.user?.login === 'github-actions[bot]' &&
      item.title === title &&
      item.body?.startsWith(marker),
  )
  if (!draft.pending.length)
    return issue?.state === 'open' ? { number: issue.number, data: { state: 'closed' } } : null
  const body = issueBody(draft.pending)
  if (!issue) return { data: { title, body } }
  if (issue.body === body) return null
  return { number: issue.number, data: { body, state: 'open' } }
}

if (import.meta.main) {
  const repo = process.env.GITHUB_REPOSITORY
  if (
    process.env.GITHUB_ACTIONS !== 'true' ||
    !process.env.GH_TOKEN ||
    !repo ||
    !/^[\w-]+\/[\w.-]+$/.test(repo)
  )
    throw new Error('Run the review step from GitHub Actions')
  const draft = JSON.parse(readFileSync('.review.json', 'utf8'))
  if (draft.complete !== true) {
    console.warn('Review skipped due to incomplete source data.')
  } else {
    const path = 'repos/' + repo + '/issues'
    const gh = (args, input) =>
      execFileSync('gh', ['api', '--hostname', 'github.com', ...args], {
        encoding: 'utf8',
        input,
        maxBuffer: 8 * 1024 * 1024,
      })
    const pages = gh([
      path + '?creator=github-actions%5Bbot%5D&state=all&per_page=100',
      '--paginate',
      '--slurp',
    ])
    const action = planReview(draft, JSON.parse(pages).flat())
    if (action) {
      const endpoint = action.number ? path + '/' + action.number : path
      gh(
        [endpoint, '--method', action.number ? 'PATCH' : 'POST', '--input', '-', '--silent'],
        JSON.stringify(action.data),
      )
      console.log('Updated rolling review issue.')
    } else console.log('No review changes.')
  }
}
