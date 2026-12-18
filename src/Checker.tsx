import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react'
import { checkExposure, type ExposureResult } from './xon'
import { External, Heading } from './ui'
import { displayDate } from './register'
import { linkedIncident } from './coverage'
const service = 'https://xposedornot.com/'
const messages = {
  invalid: 'Enter a full email address such as name@example.com.',
  unavailable: 'We couldn’t reach XposedOrNot. Try again later or check directly with the service.',
  unexpected: 'XposedOrNot returned a response we couldn’t verify. No conclusion is available.',
  none: 'No public matches were found for this address in XposedOrNot’s dataset. This does not guarantee your information is safe.',
  timeout: 'The check timed out. Try again later or use XposedOrNot directly.',
  restricted:
    'This result may require verification. Check directly with XposedOrNot to verify your identity.',
  aborted: 'The check was cancelled.',
}
function RegisterLink() {
  return (
    <p>
      This check may miss Australian breaches, including older incidents and private listings.{' '}
      <a href="#incidents">Search Australian reports by organisation</a> for official notices and advice.{' '}
      <a href="#quality">See which reports are searchable by email</a>.
    </p>
  )
}
export function Results({ result }: { result: ExposureResult }) {
  if (result.status !== 'found')
    return (
      <div className="response" role="status">
        <p>
          {result.status === 'rate-limited'
            ? 'Request limit reached. Wait at least ' +
              (result.retryAfter ?? 60) +
              ' seconds before trying again.'
            : messages[result.status]}
        </p>
        {result.status === 'none' && <RegisterLink />}
        {result.status !== 'invalid' && <External href={service}>Check directly with XposedOrNot</External>}
      </div>
    )
  const { breaches, risk } = result
  const results = breaches
    .toSorted((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .map((breach) => ({ breach, report: linkedIncident(breach) }))
  const types = results
    .flatMap(({ breach, report }) => [...breach.dataTypes, ...(report?.data ?? [])])
    .join(' ')
  const password = breaches.some((b) => b.passwords) || /\bpasswords?\b/i.test(types)
  const bank = /bank|(?:credit|debit|payment) cards?|transaction|financial/i.test(types)
  const identity = /passport|driver|licen[cs]e|government id|tax file|medicare/i.test(types)
  const phone = /phone|mobile/i.test(types)
  return (
    <div className="response">
      <h2 role="status">
        {breaches.length} public {breaches.length === 1 ? 'breach' : 'breaches'} found
      </h2>
      <p>XposedOrNot risk assessment · {risk ?? 'Unavailable'}</p>
      <p>
        Data types and advice describe the incidents. Your individual record may have contained fewer details.
      </p>
      <p>
        {password
          ? 'Passwords were reported in one or more breaches. Change any affected and reused passwords now.'
          : 'Password exposure is unconfirmed. Use a unique password for each account.'}{' '}
        Secure your email first and turn on multi-factor authentication.
      </p>
      {bank && (
        <p>
          Contact your bank through its app or the number on your card. Report unfamiliar transactions
          immediately.
        </p>
      )}
      {identity && (
        <p>
          Contact the issuing agency to ask about fraud protections or replacing affected identity documents.
        </p>
      )}
      {phone && (
        <p>
          Be wary of unexpected calls and texts. If you suddenly lose mobile service, ask your telco to check
          for a SIM swap or number transfer.
        </p>
      )}
      <a className="text-link" href="#guide">
        Recovery steps by data type <ArrowRight size={16} />
      </a>
      <RegisterLink />
      <h3>Exposure timeline</h3>
      {results.map(({ breach: b, report }, i) => (
        <article className={'breach' + (b.australian || report ? ' local' : '')} key={i}>
          <small>
            {displayDate(b.date)}
            {report ? ' · Australian register' : b.australian ? ' · Australian domain' : ''}
            {b.unverified && ' · Unverified by XposedOrNot'}
          </small>
          <h4>{b.url ? <External href={b.url}>{b.name}</External> : b.name}</h4>
          {b.domain && <span>{b.domain}</span>}
          <p>Potentially exposed · {b.dataTypes.join(', ') || 'Not specified'}</p>
          <p>
            XposedOrNot password details ·{' '}
            {b.passwords ? (b.passwordRisk ?? 'Reported, protection unknown') : 'Unknown'}
          </p>
          {report && (
            <>
              <a className="text-link" href={'#incident/' + report.id}>
                Australian report · {report.organisation} ({report.disclosed.slice(0, 4)}){' '}
                <ArrowRight size={16} />
              </a>
              <p>Reported categories · {report.data.join(', ') || 'Not specified'}</p>
              {report.actions.map((action) => (
                <p key={action}>{action}</p>
              ))}
            </>
          )}
        </article>
      ))}
      <p className="note">
        Public matches come from <External href={service}>XposedOrNot</External>. Linked Australian reports
        show separately reviewed information. A .au domain alone does not establish where people live.
      </p>
    </div>
  )
}
export function Checker({ homepage = false }: { homepage?: boolean }) {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ExposureResult>()
  const controller = useRef<AbortController | null>(null)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const clear = () => {
      controller.current?.abort()
      if (field.current) field.current.value = ''
      setResult(undefined)
      setLoading(false)
    }
    window.addEventListener('pagehide', clear)
    window.addEventListener('hashchange', clear)
    return () => {
      controller.current?.abort()
      window.removeEventListener('pagehide', clear)
      window.removeEventListener('hashchange', clear)
    }
  }, [])
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (loading || !field.current) return
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current
    const value = field.current.value
    setResult(undefined)
    setLoading(true)
    field.current.value = ''
    const response = await checkExposure(value, current.signal)
    if (!current.signal.aborted) {
      setLoading(false)
      setResult(response)
    }
  }
  return (
    <section className={homepage ? 'panel checker home-check' : 'panel checker'}>
      {homepage ? (
        <>
          <div className="email-radar" aria-hidden="true">
            <Mail size={72} strokeWidth={1.4} />
            <ShieldCheck size={45} strokeWidth={1.8} />
          </div>
          <h1>Has your email appeared in a data breach?</h1>
          <p>Enter your email address to check for matches in XposedOrNot’s global breach database.</p>
        </>
      ) : (
        <>
          <ShieldCheck className="checker-icon" aria-hidden size={30} />
          <h2>Check your email address</h2>
          <p>See if your email appears in known data breaches worldwide.</p>
        </>
      )}
      <form onSubmit={submit} autoComplete="off" noValidate>
        <label className="email">
          <Mail size={18} />
          <input
            id="check-email"
            type="email"
            enterKeyHint="search"
            ref={field}
            aria-label="Email address"
            placeholder="Enter your email address"
            maxLength={254}
            autoCapitalize="off"
            spellCheck={false}
            autoComplete="off"
            disabled={loading}
            onInput={() => setResult(undefined)}
          />
        </label>
        <button className="primary" disabled={loading}>
          {loading ? 'Checking…' : homepage ? 'Check my email' : 'Check exposure'}
          <ArrowRight size={17} />
        </button>
      </form>
      {result && (
        <>
          <Results result={result} />
          <button
            className="secondary mt-4"
            onClick={() => {
              setResult(undefined)
              field.current?.focus()
            }}
          >
            Clear results
          </button>
        </>
      )}
    </section>
  )
}
export function CheckPage() {
  return (
    <>
      <Heading title="Check my exposure">
        Search public breach reports from Australia and around the world.
      </Heading>
      <div className="two-col">
        <Checker />
        <aside className="panel prose">
          <h2>What a match means</h2>
          <p>
            An email address was linked to a reported breach. The data types describe the incident as a whole.
            Your individual record may have contained fewer details.
          </p>
          <p>
            Results come from XposedOrNot’s global catalogue, which differs from our Australian register.
            Private entries may require verification on the provider’s site.{' '}
            <a href="#quality">Check Australian coverage</a>.
          </p>
          <h3>Before you search</h3>
          <p>
            This check sends the address in a request URL to XposedOrNot. The provider and its infrastructure
            can process the address and your IP. This search is not anonymous.
          </p>
          <External href={service}>Use XposedOrNot directly</External>
        </aside>
      </div>
    </>
  )
}
