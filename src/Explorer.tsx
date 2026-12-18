import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Copy, Search, SlidersHorizontal } from 'lucide-react'
import { incidents, displayDate, findIncidents, states, regions, number, repo, ausData } from './register'
import { Heading, IncidentList, External } from './ui'
import { eventFor, explore, groupedCount, sharedEvents, sensitiveSearch } from './register'
import { IncidentCoverage, coverageStatus } from './coverage'
const unique = (values: string[]) => [...new Set(values)].sort()
const options: Record<string, [string, string[]]> = {
  industry: ['Industry', unique(incidents.map((x) => x.industry))],
  state: ['State or territory', states],
  type: ['Incident type', unique(incidents.map((x) => x.type))],
  verification: ['Verification', unique(incidents.map((x) => x.verification))],
  exposure: ['Personal data exposure', unique(incidents.map((x) => x.exposure))],
  data: ['Exposed information', unique(incidents.flatMap((x) => x.data))],
}
const pageSize = 12
export function Explorer({ query, onChange }: { query: URLSearchParams; onChange: (hash: string) => void }) {
  const [blocked, setBlocked] = useState(false)
  const [show, setShow] = useState(() =>
    [...Object.keys(options), 'from', 'to', 'event', 'coverage'].some((k) => query.has(k)),
  )
  function update(key: string, value: string) {
    const q = new URLSearchParams(query)
    if (key === 'q') {
      const reject = sensitiveSearch(value)
      setBlocked(reject)
      if (reject) value = ''
    }
    if (value) q.set(key, value)
    else q.delete(key)
    if (key !== 'page') q.delete('page')
    onChange('#incidents' + (q.size ? '?' + q : ''))
  }
  function control(key: string) {
    return {
      value: query.get(key) ?? '',
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => update(key, e.target.value),
    }
  }
  const filtered = findIncidents(incidents, query).filter(
    (r) => !query.get('coverage') || coverageStatus(r) === query.get('coverage'),
  )
  const pages = Math.ceil(filtered.length / pageSize)
  const page = Math.max(1, Math.min(pages, Math.floor(Number(query.get('page')) || 1)))
  const changePage = (n: number) => {
    update('page', String(n))
    window.scrollTo(0, 0)
  }
  const active = [...Object.keys(options), 'from', 'to', 'event', 'coverage'].filter((k) =>
    query.has(k),
  ).length
  return (
    <>
      <Heading title="Incident explorer">
        Search {incidents.length} public reports by organisation, brand, supplier or disclosure date.
      </Heading>
      <section className="panel explorer">
        <div className="search-tools">
          <label className="email">
            <Search size={18} />
            <input
              type="search"
              aria-label="Search organisations and brands or suppliers"
              placeholder="Brand or supplier"
              autoComplete="off"
              spellCheck={false}
              {...control('q')}
            />
          </label>
          <button className="secondary" aria-expanded={show} onClick={() => setShow(!show)}>
            <SlidersHorizontal size={17} />
            Filters{active ? ' (' + active + ')' : ''}
          </button>
          <select aria-label="Sort incidents" {...control('sort')}>
            <option value="">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Organisation A–Z</option>
            <option value="people">Most people affected</option>
          </select>
        </div>
        {blocked && (
          <p className="mt-4" role="alert">
            Search by organisation here. To check your own email, use the <a href="#check">email checker</a>.
          </p>
        )}
        {show && (
          <div className="filters">
            <label>
              Shared event
              <select {...control('event')}>
                <option value="">All</option>
                {sharedEvents.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.supplier}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Email check coverage
              <select {...control('coverage')}>
                <option value="">All</option>
                <option value="listed">Searchable listing</option>
                <option value="unlisted">No listing found</option>
                <option value="unknown">Unverified</option>
              </select>
            </label>
            {Object.entries(options).map(([key, [label, items]]) => (
              <label key={key}>
                {label}
                <select {...control(key)}>
                  <option value="">All</option>
                  {items.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Reported from
              <input type="date" {...control('from')} />
            </label>
            <label>
              Reported to
              <input type="date" {...control('to')} />
            </label>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-3 my-5 items-center">
          <span className="note" role="status">
            {filtered.length} matching {filtered.length === 1 ? 'report' : 'reports'}
            {groupedCount(filtered) < filtered.length &&
              ' · ' + groupedCount(filtered) + ' after grouping linked reports'}
          </span>
          {query.size > 0 && (
            <button
              className="text-link"
              onClick={() => {
                setBlocked(false)
                onChange('#incidents')
              }}
            >
              Reset filters
            </button>
          )}
        </div>
        {filtered.length ? (
          <>
            <IncidentList full rows={filtered.slice((page - 1) * pageSize, page * pageSize)} />
            <div className="pagination">
              <button className="secondary" disabled={page === 1} onClick={() => changePage(page - 1)}>
                <ArrowLeft size={16} />
                Previous
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button className="secondary" disabled={page >= pages} onClick={() => changePage(page + 1)}>
                Next
                <ArrowRight size={16} />
              </button>
            </div>
          </>
        ) : (
          <p className="py-8 text-center">
            {query.get('to') && (query.get('from') ?? '') > (query.get('to') ?? '')
              ? 'The end date must follow the start date.'
              : 'No reports match. Try a shorter name or widen the date range.'}
          </p>
        )}
      </section>
      <p className="note mt-4">
        Affected figures are reported estimates of individuals. State filters include only named
        jurisdictions. <a href="#sources">About these records</a>
      </p>
    </>
  )
}
export function Details({ id }: { id: string }) {
  const [copied, setCopied] = useState('')
  const row = incidents.find((r) => r.id === id)
  if (!row)
    return (
      <Heading title="Incident unavailable">
        <a href="#incidents">Browse all incidents</a>
      </Heading>
    )
  const related = incidents.filter((r) => r.id !== row.id && r.organisation === row.organisation)
  const shared = eventFor(row)
  const fields = [
    ['Incident type', row.type],
    ['Industry', row.industry],
    ['Country', row.country ?? 'Unknown'],
    ['State or territory', regions(row).join(', ') || 'Not specified'],
    ['Status at last report', row.status],
    ['Incident verification', row.verification],
    ['Personal data exposure', row.exposure],
    ['Reported people affected', number(row.affected)],
    ['Australians affected', number(row.australians)],
  ]
  const timeline = [
    ['Occurred', row.incidentDate],
    ['Discovered', row.discovered],
    ['Publicly reported', row.disclosed],
  ]
  return (
    <>
      <a href="#incidents" className="text-link mb-4">
        <ArrowLeft size={16} />
        All incidents
      </a>
      <Heading
        title={row.organisation}
        action={
          <button
            className="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.href)
                setCopied('Link copied')
              } catch {
                setCopied(location.href)
              }
            }}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied || 'Copy link'}
          </button>
        }
      >
        {row.type} · Reported {displayDate(row.disclosed)}
      </Heading>
      <div className="two-col">
        <section className="panel prose">
          <h2>What happened</h2>
          <p>{row.summary}</p>
          {row.needsImpactReview && (
            <p className="note">
              This report was added automatically from a primary disclosure. An editor still needs to check
              the impact.
            </p>
          )}
          {shared && (
            <p>
              <a href={explore('event', shared.id)}>
                View all {shared.reports.length} reports linked to {shared.supplier}
              </a>{' '}
              · {shared.service}. Each organisation reports its own impact.{' '}
              <External href={shared.source}>Shared incident source</External>
            </p>
          )}
          {row.credit && (
            <p className="note">
              Adapted from <External href={row.sources.at(-1)!.url}>Aus Data Breaches</External>. See the
              supporting reports below.
            </p>
          )}
          <h3>Potentially exposed information</h3>
          <p>{row.data.join(', ') || 'No specific data categories confirmed.'}</p>
          <IncidentCoverage row={row} />
          <h3>What you can do</h3>
          <ul>
            {row.actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
          <a href="#guide" className="text-link">
            Identity protection guide <ArrowRight size={16} />
          </a>
          <h3>Sources & verification</h3>
          {row.statement && <External href={row.statement}>Official statement</External>}
          {row.sources.map((s) => (
            <div key={s.url} className="source">
              <small>
                {s.kind} · {s.publisher}
                {s.date && ' · ' + displayDate(s.date)}
              </small>
              <External href={s.url}>{s.title}</External>
            </div>
          ))}
          {row.credit && (
            <p>
              Adapted from <External href={ausData}>Aus Data Breaches</External> · CC BY 4.0 · Grade{' '}
              {row.credit.grade} · Source review {displayDate(row.credit.reviewed)}.{' '}
              <a href="#sources">How grades work</a>
            </p>
          )}
          <p className="note">
            Verified {displayDate(row.verifiedAt, true)}
            <br />
            Updated {displayDate(row.updatedAt, true)}
          </p>
          <External href={repo + '/issues/new?title=Correction%20' + row.id}>Report an error</External>
        </section>
        <aside className="panel prose">
          <h2>Incident details</h2>
          {row.website && <External href={row.website}>Organisation website</External>}
          <dl>
            {fields.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="note">
            Numbers are estimates where supplied. Totals may include people outside Australia.
          </p>
          <h3>Timeline</h3>
          <dl>
            {timeline.map(([label, date]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{displayDate(date)}</dd>
              </div>
            ))}
          </dl>
          {related.length > 0 && (
            <>
              <h3>Other reports for {row.organisation}</h3>
              {related.map((report) => (
                <p key={report.id}>
                  <a href={'#incident/' + report.id}>
                    {displayDate(report.disclosed)} · {report.type}
                  </a>
                </p>
              ))}
            </>
          )}
        </aside>
      </div>
    </>
  )
}
