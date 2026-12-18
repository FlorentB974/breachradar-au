import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ShieldCheck,
  ShieldAlert,
  Radio,
  ArrowRight,
  Sun,
  Moon,
  Menu,
  X,
  CalendarDays,
  ChartNoAxesCombined,
  RefreshCw,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './styles.css'
import {
  incidents,
  number,
  repo,
  displayDate,
  updated,
  isoToday,
  startDate,
  explore,
  series,
  checks,
  cleanRoute,
  overdue,
  ausData,
} from './register'
import { Heading, IncidentList, External } from './ui'
import { Statistics, Ranking, Activity, StateMap } from './Charts'
import { Explorer, Details } from './Explorer'
import { Checker, CheckPage } from './Checker'
import { Alerts, Guide, Privacy, Sources } from './Info'
import { Quality } from './Quality'

function Spark({ values }: { values: number[] }) {
  const path = values
    .map(
      (v, i) =>
        (i === 0 ? 'M' : 'L') +
        ((i * 98) / (values.length - 1)).toFixed(1) +
        ' ' +
        (34 - (30 * v) / Math.max(...values, 1)).toFixed(1),
    )
    .join(' ')
  return (
    <svg className="spark" viewBox="0 0 100 38" aria-hidden>
      <path d={path + ' L98 38H0Z'} opacity=".09" fill="currentColor" />
      <path d={path} stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" />
      <circle cx="98" cy={34 - (30 * values.at(-1)!) / Math.max(...values, 1)} r="3" fill="currentColor" />
    </svg>
  )
}
function Overview() {
  const today = isoToday()
  const month = startDate(today, 'month'),
    year = startDate(today, 'year')
  const totals = series(incidents, 12, today)
  const daily = Array.from(
    { length: 30 },
    (_, i) =>
      incidents.filter(
        (r) => r.disclosed === new Date(Date.parse(month) + 86400000 * i).toISOString().slice(0, 10),
      ).length,
  )
  const metrics = [
    {
      label: 'Incident reports',
      value: incidents.length,
      icon: Radio,
      href: '#incidents',
      values: series(incidents, 0, today).map((x) => x.total),
      period: 'by year',
    },
    {
      label: 'Last 30 days',
      value: incidents.filter((r) => r.disclosed >= month).length,
      icon: CalendarDays,
      href: explore('from', month),
      values: daily,
      period: 'by day',
    },
    {
      label: 'Last 12 months',
      value: incidents.filter((r) => r.disclosed >= year).length,
      icon: ChartNoAxesCombined,
      href: explore('from', year),
      values: totals.map((x) => x.total),
      period: 'by calendar month',
    },
    {
      label: 'Confirmed exposure',
      value: incidents.filter((r) => r.exposure === 'Confirmed').length,
      icon: ShieldAlert,
      href: explore('exposure', 'Confirmed'),
      values: totals.map((x) => x.confirmed),
      period: 'by calendar month over the last year',
    },
  ]
  return (
    <>
      <Checker homepage />
      <Heading
        as="h2"
        title="Incident overview"
        action={
          <a href="#quality" className="fresh">
            <RefreshCw size={14} />{' '}
            {overdue(updated)
              ? 'Last catalogue check'
              : checks.some((s) => s.error)
                ? 'Partial update'
                : 'Catalogue checked'}{' '}
            {displayDate(updated, true)}
          </a>
        }
      >
        Public reports affecting Australians. One incident can involve several organisations.
      </Heading>
      <div className="metrics">
        {metrics.map(({ label, value, icon: Icon, href, values, period }) => (
          <a className="panel metric" key={label} href={href} title={'Reports ' + period}>
            <span>
              <Icon size={18} aria-hidden />
              {label}
            </span>
            <div>
              <strong>{number(value)}</strong>
              <Spark values={values} />
            </div>
          </a>
        ))}
      </div>
      <div className="dashboard">
        <Activity />
        <StateMap />
        <section className="panel latest">
          <div className="panel-head">
            <h2>Latest incidents</h2>
            <a className="text-link" href="#incidents">
              View all <ArrowRight size={16} />
            </a>
          </div>
          <IncidentList full rows={incidents.slice(0, 5)} />
        </section>
      </div>
      <div className="stats-grid mt-5">
        <Ranking title="Reports by industry" field="industry" />
        <Ranking title="Reports by incident type" field="type" />
      </div>
      <p className="note mt-5">
        Coverage depends on public reporting. This register does not include every cyberattack in Australia.{' '}
        <a href="#sources">How we count incidents</a>
      </p>
    </>
  )
}
const tabs = {
  overview: 'Overview',
  incidents: 'Incidents',
  statistics: 'Statistics',
  alerts: 'Alerts',
  guide: 'Protection guide',
  quality: 'Data quality',
}
const names: Record<string, string> = {
  ...tabs,
  incident: 'Incident details',
  check: 'Check my exposure',
  sources: 'Sources & methodology',
  privacy: 'Privacy & security',
}
function currentRoute() {
  const hash = cleanRoute(location.hash)
  if (hash !== location.hash) history.replaceState(null, '', hash)
  return hash
}
function App() {
  const [hash, setHash] = useState(location.hash)
  const [menu, setMenu] = useState(false)
  const [light, setLight] = useState(() => {
    try {
      return localStorage.getItem('theme') === 'light'
    } catch {
      return false
    }
  })
  const [route, params] = hash.slice(1).split('?')
  const [page, id] = route.split('/')
  const current = page || 'overview'
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark'
    try {
      localStorage.setItem('theme', light ? 'light' : 'dark')
    } catch {
      /* Storage is optional. */
    }
  }, [light])
  useEffect(() => {
    const navigate = () => {
      setHash(currentRoute())
      setMenu(false)
      window.scrollTo(0, 0)
      document.querySelector('main')?.focus({ preventScroll: true })
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('keydown', close)
    }
  }, [])
  useEffect(() => {
    document.title = (names[current] ?? 'Not found') + ' · BreachRadar AU'
  }, [current])
  const pages: Record<string, React.ReactNode> = {
    overview: <Overview />,
    incidents: (
      <Explorer
        query={new URLSearchParams(params)}
        onChange={(next) => {
          const safe = cleanRoute(next)
          history.replaceState(null, '', safe)
          setHash(safe)
        }}
      />
    ),
    incident: <Details id={id} key={id} />,
    statistics: <Statistics />,
    quality: <Quality />,
    check: <CheckPage />,
    guide: <Guide />,
    privacy: <Privacy />,
    alerts: <Alerts />,
    sources: <Sources />,
  }
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.querySelector('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <header>
        <div className="wrap top">
          <a className="logo" href="#overview" onClick={() => setMenu(false)}>
            <img src={import.meta.env.BASE_URL + 'radar.svg'} alt="" width="36" height="36" />
            <span>
              BreachRadar <b>AU</b>
            </span>
          </a>
          <nav className={menu ? 'open' : ''} id="nav" aria-label="Main navigation">
            {Object.entries(tabs).map(([key, name]) => (
              <a
                key={key}
                href={'#' + key}
                onClick={() => setMenu(false)}
                aria-current={
                  key === current || (key === 'incidents' && page === 'incident') ? 'page' : undefined
                }
              >
                {name}
              </a>
            ))}
            <a className="mobile-only" href="#check" onClick={() => setMenu(false)}>
              Check my exposure
            </a>
          </nav>
          <div className="tools">
            <button
              className="icon-button"
              aria-label={'Use ' + (light ? 'dark' : 'light') + ' mode'}
              onClick={() => setLight(!light)}
            >
              {light ? <Moon size={19} /> : <Sun size={19} />}
            </button>
            <a
              className="primary"
              aria-label="Check my exposure"
              href="#check"
              onClick={(event) => {
                setMenu(false)
                if (
                  current === 'overview' &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.altKey
                ) {
                  event.preventDefault()
                  document.getElementById('check-email')?.focus()
                }
              }}
            >
              <ShieldCheck size={18} />
              Check my exposure
            </a>
            <button
              className="icon-button mobile-only"
              aria-expanded={menu}
              aria-controls="nav"
              aria-label={menu ? 'Close menu' : 'Open menu'}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main tabIndex={-1} className="wrap" id="main" onClick={() => setMenu(false)}>
        {Object.hasOwn(pages, current) ? (
          pages[current]
        ) : (
          <Heading title="Page not found">
            <a href="#overview">Return to overview</a>
          </Heading>
        )}
      </main>
      <footer>
        <div className="wrap">
          <span>
            BreachRadar AU · Data adapted from <External href={ausData}>Aus Data Breaches</External> (CC BY
            4.0)
          </span>
          <div>
            <a href="#quality">Data quality</a>
            <a href="#sources">Sources & methodology</a>
            <a href="#privacy">Privacy</a>
            <External href={repo}>GitHub</External>
          </div>
        </div>
      </footer>
    </>
  )
}
currentRoute()
createRoot(document.getElementById('root')!).render(<App />)
