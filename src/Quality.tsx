import { Activity, ArrowRight, CircleCheck, Clock, CircleAlert } from 'lucide-react'
import { External, Heading } from './ui'
import {
  incidents,
  number,
  displayDate,
  explore,
  repo,
  sharedEvents,
  checks,
  groupedCount,
  overdue,
} from './register'
import { coverageStatus, checkedAt } from './coverage'
import coverage from './data/coverage.json'
import snapshot from './data/quality.json'

const { queue, watches, feeds } = snapshot
const unavailable: { id: string; checked: string; success: string | null }[] = snapshot.unavailableStatements
const catalogue: { entries: number; checked: number; failed: number; published: number } | null =
  snapshot.catalogue
const outstanding = Object.values(queue).reduce((sum, n) => sum + n, 0)
const statuses = [
  ['Searchable listing', 'listed'],
  ['No listing found', 'unlisted'],
  ['Unverified', 'unknown'],
] as const
const coverageRows = statuses.map(([label, key]) => ({
  label,
  key,
  count: incidents.filter((row) => coverageStatus(row) === key).length,
}))
const completeness = [
  ['Confirmed incident', incidents.filter((row) => row.verification === 'Confirmed').length],
  [
    'Two or more source domains',
    incidents.filter(
      (row) => new Set(row.sources.map((s) => new URL(s.url).hostname.replace(/^www\./, ''))).size > 1,
    ).length,
  ],
  ['Known occurrence date or period', incidents.filter((row) => row.incidentDate).length],
  [
    'Reported number of people affected',
    incidents.filter((row) => row.affected !== null || row.australians !== null).length,
  ],
  ['Australian figure reported separately', incidents.filter((row) => row.australians !== null).length],
] as const
const lastEdit = incidents
  .map((row) => row.updatedAt)
  .sort()
  .at(-1)
const categories: Record<string, string> = {
  ASX: 'ASX issuer',
  Government: 'Government',
  Company: 'Company',
  Media: 'Reporting',
}
const sources = [
  ...checks.map((s) => ({ ...s, feed: feeds.find((f) => f.url === s.url), hours: 12 })),
  {
    name: 'XposedOrNot public catalogue',
    url: 'https://xposedornot.com/api_doc',
    success: checkedAt,
    error: coverage.unavailable ? 'Catalogue check unavailable' : null,
    feed: undefined,
    hours: 48,
  },
]

function SourceChecks() {
  const fresh = sources.filter((row) => !row.error && !overdue(row.success, row.hours)).length
  return (
    <section className="panel source-checks">
      <div className="panel-head">
        <h2>Source freshness</h2>
        <span>
          {fresh} of {sources.length} feeds current
        </span>
      </div>
      <p className="note">
        Public feeds run every six hours and the email service catalogue is checked daily. A check is overdue
        after two missed intervals. A successful check may find no new reports.
      </p>
      <ul>
        {sources.map(({ name, url, error, success, feed, hours }) => {
          const late = overdue(success, hours)
          const Icon = error ? CircleAlert : late ? Clock : CircleCheck
          return (
            <li key={url}>
              <div>
                <External href={url}>{name}</External>
                <small>
                  {feed
                    ? categories[feed.kind] +
                      ' · ' +
                      (feed.matched === null ? 'Scan unavailable' : feed.matched + ' matching links') +
                      ' · ' +
                      feed.pending +
                      ' pending'
                    : hours === 48
                      ? 'Search coverage'
                      : name.startsWith('ACSC')
                        ? 'Warnings'
                        : name.startsWith('OAIC')
                          ? 'Official statistics'
                          : 'Incident catalogue'}
                </small>
              </div>
              <span className={error || late ? 'needs-check' : ''}>
                <Icon size={16} aria-hidden />
                {error ? 'Failed' : late ? 'Overdue' : 'Current'}
              </span>
              <div>
                <small>{error ? 'Last success before failure' : 'Last successful check'}</small>
                {success ? displayDate(success, true) : 'No successful check'}
              </div>
            </li>
          )
        })}
      </ul>
      {unavailable.length > 0 && (
        <div className="watch-failures">
          <h3>Disclosures awaiting a successful recheck</h3>
          <p className="note">
            These individual pages could not be verified on the last attempt. Their published reports remain
            available.
          </p>
          <ul>
            {unavailable.map(({ id, checked, success }) => (
              <li key={id}>
                <a className="text-link" href={'#incident/' + id}>
                  {incidents.find((r) => r.id === id)?.organisation} <ArrowRight size={15} />
                </a>
                <span className="needs-check">
                  <CircleAlert size={16} aria-hidden />
                  Unavailable
                </span>
                <div>
                  <small>Attempted {displayDate(checked, true)}</small>
                  {success ? 'Last success ' + displayDate(success, true) : 'No successful recheck'}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="note">
        The ASX scan covers only the issuers listed here. We retain previous data when a source fails.{' '}
        <a href="#sources">Sources and methods</a>
      </p>
    </section>
  )
}

export function Quality() {
  const groups = [...sharedEvents].sort((a, b) => b.reports.length - a.reports.length)
  return (
    <>
      <Heading
        title="Data quality"
        action={
          <span className="fresh">
            <Activity size={16} /> Last scan {displayDate(snapshot.checkedAt, true)}
          </span>
        }
      >
        What the register covers, which reports support an email check and what still needs review.
      </Heading>
      <div className="stats-grid quality">
        <section className="panel">
          <div className="panel-head">
            <h2>Register coverage</h2>
            <a className="text-link" href="#incidents">
              Explore <ArrowRight size={16} />
            </a>
          </div>
          <p className="quality-number">
            <strong>{number(incidents.length)}</strong> public reports
          </p>
          {completeness.map(([label, count]) => (
            <div className="quality-measure" key={label}>
              <div>
                {label}
                <strong>{number(count)}</strong>
              </div>
              <div aria-hidden>
                <span style={{ width: (100 * count) / incidents.length + '%' }} />
              </div>
            </div>
          ))}
          <p className="note">
            Each bar uses all {incidents.length} reports as its base. Different domains can cite the same
            original statement. Last report edit on {displayDate(lastEdit, true)}.
          </p>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Email check coverage</h2>
            <a className="text-link" href="#check">
              Check email <ArrowRight size={16} />
            </a>
          </div>
          <p className="quality-number">
            <strong>{coverageRows[0].count}</strong> of {incidents.length} linked to XposedOrNot
          </p>
          <div className="coverage-strip" aria-hidden>
            {coverageRows.map((row) => (
              <span key={row.key} style={{ flex: row.count }} />
            ))}
          </div>
          {coverageRows.map(({ label, key, count }) => (
            <a className={'quality-row coverage-' + key} key={key} href={explore('coverage', key)}>
              <span>{label}</span>
              <strong>{number(count)}</strong>
              <ArrowRight size={15} />
            </a>
          ))}
          <p className="note">
            A searchable listing means we matched a public breach to this report. The provider may hold only
            some affected addresses. No listing means we found no match by name, brand or known domain.
          </p>
          <p className="note">
            {coverage.unavailable ? 'Latest check failed. ' : ''}Last successful comparison on{' '}
            {displayDate(checkedAt, true)}.
          </p>
        </section>
        <section className="panel">
          <h2>Shared supplier incidents</h2>
          <p className="mt-3">
            Grouping known links reduces {incidents.length} reports to {groupedCount(incidents)}. Other links
            may still be missing.
          </p>
          {groups.map((group) => (
            <a className="quality-row" key={group.id} href={explore('event', group.id)}>
              <span>
                {group.supplier}
                <small>{group.service}</small>
              </span>
              <strong>{group.reports.length} reports</strong>
              <ArrowRight size={15} />
            </a>
          ))}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Review queue</h2>
            <External href={repo + '/issues/1'}>Open queue</External>
          </div>
          <p className="quality-number">
            <strong>{outstanding}</strong> {outstanding === 1 ? 'item' : 'items'} awaiting review
          </p>
          <p className="note">
            Several sources can refer to one incident. We check each lead before adding or changing a report.
          </p>
          {Object.entries({
            'Publisher links': queue.discovery,
            'Catalogue records': queue.catalogue,
            'Changed statements': queue.followup,
            'Impact checks': queue.impact,
            'OAIC data updates': queue.metadata,
          }).map(([name, n]) => (
            <div className="quality-row" key={name}>
              <span>{name}</span>
              <strong>{n}</strong>
            </div>
          ))}
          <p className="note">
            {catalogue
              ? 'Last scan covered ' +
                number(catalogue.entries) +
                ' catalogue records. ' +
                catalogue.checked +
                ' new primary notices checked, ' +
                catalogue.published +
                ' published automatically.'
              : 'The last catalogue scan failed. Existing records were retained.'}
          </p>
          <p className="note">
            We rotate through {watches.monitored} recent disclosures to detect revisions. Last scan checked{' '}
            {watches.checked}, with {watches.failed} unavailable.
          </p>
        </section>
        <SourceChecks />
      </div>
    </>
  )
}
