import { useState } from 'react'
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts'
import { ArrowRight, MapPin } from 'lucide-react'
import { outlines } from './states'
import { incidents, groupedCount, regions, explore, tally, series, isoToday, number } from './register'
import { External, Heading } from './ui'
import oaic from './data/oaic.json'

const points: Record<string, number[]> = {
  WA: [67, 190],
  NT: [192, 109],
  SA: [213, 222],
  QLD: [311, 137],
  NSW: [333, 222],
  VIC: [280, 289],
  ACT: [418, 283],
  TAS: [334, 350],
}
export function StateMap() {
  const [selected, setSelected] = useState('')
  const counts = new Map(tally(incidents.flatMap(regions)))
  const total = incidents.filter((r) => regions(r).length).length
  return (
    <section className="panel map-panel">
      <div className="panel-head">
        <h2>Reports by state</h2>
        <MapPin size={18} aria-hidden />
      </div>
      <div className="map-stage">
        <svg
          viewBox="-45 -12 535 399"
          className="australia"
          role="img"
          aria-label="Australia with state and territory counts"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern id="dots" width="5.2" height="5.2" patternUnits="userSpaceOnUse">
              <circle cx="2.6" cy="2.6" r="1.85" fill="var(--dot)" />
            </pattern>
            <linearGradient id="land" x1="0" x2="1" y1="0" y2="1">
              <stop stopColor="var(--sea)" />
              <stop offset="1" stopColor="var(--coast)" />
            </linearGradient>
            <linearGradient id="sweep">
              <stop stopColor="var(--blue)" stopOpacity=".18" />
              <stop offset="1" stopColor="var(--blue)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="var(--radar)" strokeWidth="1.2">
            {[75, 141, 207, 273, 339].map((n) => (
              <circle key={n} cx="222" cy="194" r={n} />
            ))}
            <path d="M-180 194H660M222 -100V480" strokeDasharray="4 7" />
          </g>
          <path d="M222 194 455 -15H650V135Z" fill="url(#sweep)" />
          {Object.entries(outlines).map(([key, d]) => (
            <g key={key}>
              <path
                d={d}
                fill={selected === key ? 'var(--blue)' : 'url(#land)'}
                stroke="var(--boundary)"
                strokeWidth="1.5"
              />
              <path d={d} fill="url(#dots)" />
            </g>
          ))}
          <path d="M366 268 413 283" stroke="var(--link)" strokeWidth="1.7" />
          <circle cx="366" cy="268" r="4" fill="#81f7ff" />
        </svg>
        {Object.entries(points).map(([state, [x, y]]) => (
          <a
            key={state}
            href={explore('state', state)}
            className="pin"
            aria-label={state + ', ' + (counts.get(state) ?? 0) + ' reports'}
            onFocus={() => setSelected(state)}
            onBlur={() => setSelected('')}
            onMouseEnter={() => setSelected(state)}
            onMouseLeave={() => setSelected('')}
            style={{ left: ((x + 45) / 535) * 100 + '%', top: ((y + 12) / 399) * 100 + '%' }}
          >
            <i />
            {state} <b>{counts.get(state) ?? 0}</b>
          </a>
        ))}
      </div>
      <p className="map-caption">{total} reports name one or more states or territories</p>
    </section>
  )
}
const axis = { fontSize: 12, fill: 'var(--muted)' }
const style = {
  background: 'var(--raised)',
  border: '1px solid var(--line)',
  borderRadius: 8,
  color: 'var(--text)',
  fontSize: 13,
}
export function Activity({ stats = false }: { stats?: boolean }) {
  const [range, setRange] = useState(stats ? 0 : 12)
  const [visible, setVisible] = useState([true, true])
  const points = series(incidents, range, isoToday())
  const curves = [
    { key: 'total', name: 'All incidents reported', color: 'var(--blue)' },
    { key: 'confirmed', name: 'Confirmed exposure', color: 'var(--teal)' },
  ]
  return (
    <section className="panel activity">
      <div className="panel-head">
        <h2>Incident reports</h2>
        <div className="segments" aria-label="Chart period" role="group">
          {[6, 12, 0].map((n) => (
            <button key={n} aria-pressed={n === range} onClick={() => setRange(n)}>
              {n ? n + 'M' : 'All'}
            </button>
          ))}
        </div>
      </div>
      <div className="legend">
        {curves.map(({ name, color }, i) => (
          <button
            key={name}
            aria-pressed={visible[i]}
            onClick={() => setVisible(visible.map((v, j) => (i === j ? !v : !v ? true : v)))}
          >
            <i style={{ background: color }} />
            {name}
          </button>
        ))}
      </div>
      <div className="plot" role="group" aria-label="Tracked public disclosures by reporting period">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={points} margin={{ right: 18, top: 12, left: 2, bottom: 0 }}>
            <defs>
              {curves.map(({ key, color }) => (
                <linearGradient key={key} id={key} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={color} stopOpacity=".34" />
                  <stop offset="1" stopColor={color} stopOpacity=".01" />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke="var(--grid)" vertical={false} strokeDasharray="4 5" />
            <XAxis
              dataKey="label"
              tick={axis}
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              minTickGap={10}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={axis}
              tickLine={false}
              width={34}
              tickMargin={10}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={style}
              labelFormatter={(_, items) => items[0]?.payload.period}
              cursor={{ stroke: 'var(--muted)', strokeDasharray: '4 4' }}
            />
            {curves.map(({ key, name, color }, i) => (
              <Area
                hide={!visible[i]}
                key={key}
                dataKey={key}
                name={name}
                type="monotone"
                stroke={color}
                strokeWidth={2.6}
                fill={'url(#' + key + ')'}
                dot={{ fill: 'var(--panel)', strokeWidth: 2, r: 3.5 }}
                activeDot={{ r: 5, stroke: 'var(--panel)' }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {stats && (
        <details>
          <summary>View {range ? 'monthly' : 'annual'} counts</summary>
          <table>
            <thead>
              <tr>
                <th>Reported</th>
                <th>All reports</th>
                <th>Confirmed exposure</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.key}>
                  <td>{p.period}</td>
                  <td>{p.total}</td>
                  <td>{p.confirmed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  )
}
export function Ranking({
  title,
  field,
  full = false,
}: {
  title: string
  field: 'industry' | 'type' | 'data'
  full?: boolean
}) {
  const [all, setAll] = useState(false)
  const counts = tally(incidents.flatMap((x) => x[field]))
  return (
    <section className="panel ranking">
      <div className="panel-head">
        <h2>{title}</h2>
        {!full && (
          <a href="#statistics" aria-label={'More statistics for ' + title}>
            <ArrowRight size={19} />
          </a>
        )}
      </div>
      {field === 'data' && (
        <p className="note mt-3">A report can mention several data types. Exposure may vary by person.</p>
      )}
      {counts.slice(0, all ? undefined : full ? 8 : 5).map(([name, n]) => (
        <a className="rank" key={name} href={explore(field, name)}>
          <span>{name}</span>
          <b>{number(n)}</b>
          <i>
            <i style={{ width: (n / counts[0][1]) * 100 + '%' }} />
          </i>
        </a>
      ))}
      {full && counts.length > 8 && (
        <button className="text-link" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : 'Show all (' + counts.length + ')'}
        </button>
      )}
    </section>
  )
}
function Population() {
  const [scope, setScope] = useState<'affected' | 'australians'>('affected')
  const [all, setAll] = useState(false)
  const estimates = incidents
    .flatMap((row) => {
      const people = row[scope]
      return people == null ? [] : [{ row, people }]
    })
    .sort((a, b) => b.people - a.people)
  return (
    <section className="panel">
      <h2>People affected per report</h2>
      <div className="segments mt-3" role="group" aria-label="Population estimates">
        {(['affected', 'australians'] as const).map((key) => (
          <button
            key={key}
            aria-pressed={key === scope}
            onClick={() => {
              setScope(key)
              setAll(false)
            }}
          >
            {key === 'affected' ? 'Report totals' : 'Australians'}
          </button>
        ))}
      </div>
      <p className="note mt-3" aria-live="polite">
        {estimates.length} of {incidents.length} reports give an estimate{' '}
        {scope === 'affected'
          ? 'of people affected, including people overseas where reported.'
          : 'specifically for Australians.'}{' '}
        The same person can appear in several reports.
      </p>
      {estimates.slice(0, all ? undefined : 8).map(({ row, people }) => (
        <a key={row.id} className="rank" href={'#incident/' + row.id}>
          <span>
            {row.organisation} · {row.disclosed.slice(0, 4)}
          </span>
          <b>{number(people)}</b>
        </a>
      ))}
      {estimates.length > 8 && (
        <button className="text-link mt-5" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : 'Show all (' + estimates.length + ')'}
        </button>
      )}
      <p className="note mt-3">
        In the <a href={explore('event', 'simpology-2026')}>Simpology reports</a>, AMP Bank’s estimate covers
        its own home loan customers. The total across lenders is unknown.
      </p>
    </section>
  )
}
export function Statistics() {
  return (
    <>
      <Heading title="Statistics & trends">
        <strong>{number(incidents.length)} public reports</strong> cover {number(groupedCount(incidents))}{' '}
        events after grouping known links. One event can affect several organisations. Reports include
        accidents and service disruptions, so neither figure measures the number of attacks.{' '}
        <a href="#quality">Data quality</a>
      </Heading>
      <Activity stats />
      <p className="note mt-3">
        Charts count reports by disclosure date. Confirmed exposure means evidence of access to, loss of or
        disclosure of personal data. The current period is incomplete. Coverage varies over time and zero
        means we found no matching reports.
      </p>
      <div className="stats-grid mt-5">
        <Ranking full field="industry" title="Reports by industry" />
        <Ranking full field="type" title="Reports by incident type" />
        <Ranking full field="data" title="Reports by data type" />
        <Population />
      </div>
      <section className="panel oaic mt-7">
        <h2>OAIC breach notifications</h2>
        <p>
          The Office of the Australian Information Commissioner (OAIC) counts notifications received under the
          Notifiable Data Breaches scheme. These include human error and system faults. This separate series
          covers six-month reporting periods and can include incidents never publicly named.
        </p>
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={oaic} margin={{ top: 12 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="period" tick={axis} tickLine={false} axisLine={false} minTickGap={20} />
              <YAxis width={38} tick={axis} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={style} cursor={{ fill: 'var(--hover)' }} />
              <Bar
                dataKey="notifications"
                name="Notifications"
                fill="var(--blue)"
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p>
          Latest period · {oaic.at(-1)?.period} · <strong>{oaic.at(-1)?.notifications} notifications</strong>
        </p>
        <details>
          <summary>All periods and official sources</summary>
          <table>
            <thead>
              <tr>
                <th>Period</th>
                <th>Notifications</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {oaic.toReversed().map((r) => (
                <tr key={r.period}>
                  <td>{r.period}</td>
                  <td>{r.notifications}</td>
                  <td>
                    <External href={r.url}>OAIC</External>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <p className="note">
          © Commonwealth of Australia, CC BY 4.0. Adapted via{' '}
          <External href="https://ausdatabreaches.com/data/">Aus Data Breaches</External>. Counts follow their
          release periods and may be revised.
        </p>
      </section>
    </>
  )
}
