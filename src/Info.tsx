import { useState } from 'react'
import { BellRing, ArrowUpRight, ChevronDown } from 'lucide-react'
import { Heading, External } from './ui'
import { checks, repo, ausData, displayDate, incidents } from './register'
import alerts from './data/alerts.json'
import { guide } from './guide'
export function Alerts() {
  const [kind, setKind] = useState('All')
  return (
    <>
      <Heading title="Cybersecurity alerts">
        General warnings from ASD’s Australian Cyber Security Centre (ACSC). They are separate from the
        Australian incident register.
      </Heading>
      <section className="panel">
        <div className="panel-head">
          <div className="segments" role="group" aria-label="Filter warnings">
            {['All', 'Alert', 'Advisory'].map((v) => (
              <button key={v} aria-pressed={kind === v} onClick={() => setKind(v)}>
                {v}
              </button>
            ))}
          </div>
          <External href="https://www.cyber.gov.au/alerts-and-advisories">Visit ACSC</External>
        </div>
        {alerts
          .filter((a) => kind === 'All' || a.kind === kind)
          .map((a) => (
            <a key={a.url} className="warning" href={a.url} target="_blank" rel="noopener noreferrer">
              <BellRing size={19} />
              <span>
                <small>
                  {displayDate(a.date)} · ACSC {a.kind}
                </small>
                {a.title}
              </span>
              <ArrowUpRight size={19} />
            </a>
          ))}
        <p className="note mt-5">
          Published titles from the ACSC RSS feeds. Check the original notices for revisions and mitigation
          steps. <a href="#sources">Feed status</a>
        </p>
      </section>
    </>
  )
}
export function Guide() {
  return (
    <>
      <Heading title="Identity protection guide">
        Choose the information that may have been exposed. If money is at risk, contact your bank immediately
        using its official app or the number on your card.
      </Heading>
      <section className="panel guide">
        {guide.map((item, i) => (
          <details key={item.topic} open={i === 0}>
            <summary>
              {item.topic}
              <ChevronDown size={18} />
            </summary>
            <ol>
              {item.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-4">
              {item.links.map((l) => (
                <External href={l.url} key={l.url}>
                  {l.label}
                </External>
              ))}
            </div>
          </details>
        ))}
      </section>
    </>
  )
}
export function Privacy() {
  return (
    <>
      <Heading title="Privacy & security" />
      <article className="panel prose reading">
        <h2>What leaves your device</h2>
        <p>
          Browsing the register loads static files from GitHub Pages.{' '}
          <External href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages">
            GitHub logs your IP address
          </External>{' '}
          for security. We run no analytics, advertising, tracking pixels or visitor database. Your colour
          preference is the only setting we store locally.
        </p>
        <p>
          Only when you press Check exposure, your browser sends the full email address to XposedOrNot over
          HTTPS in a request URL. The provider and its infrastructure receive that address and your IP. This
          is not an anonymous search. Only check an address you own.
        </p>
        <p>
          BreachRadar does not log or save addresses or results. The app asks the browser to bypass caching.
          The provider controls upstream caching and retention. Results stay in this page’s memory until
          cleared or you leave it. Network inspection tools, extensions and managed devices may see requests.
        </p>
        <p>
          <External href="https://xposedornot.com/privacy">XposedOrNot privacy</External> ·{' '}
          <External href="https://xposedornot.com/transparency">Transparency</External> ·{' '}
          <External href="https://xposedornot.com/terms">Terms</External> ·{' '}
          <External href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
            GitHub privacy
          </External>
        </p>
        <h3>Report a security issue</h3>
        <p>
          If you find a vulnerability in this site,{' '}
          <External href={repo + '/security/advisories/new'}>report it privately on GitHub</External>. Include
          reproduction steps using fictional examples. Never include personal data, credentials or breach
          results. Report cybercrime via the <a href="#guide">protection guide</a>.
        </p>
      </article>
    </>
  )
}
export function Sources() {
  return (
    <>
      <Heading title="Sources & methodology">
        An independent public register of incidents affecting Australian organisations or people in Australia.
      </Heading>
      <div className="two-col">
        <article className="panel prose">
          <h2>What counts as an incident?</h2>
          <p>
            We record publicly reported events including intrusions, service disruptions, accidental
            disclosures and confirmed breaches. This is a selection of published reports. It cannot measure
            all attacks or everyone affected in Australia.
          </p>
          <p>
            One entry represents one incident at an organisation or group. We merge duplicate reporting.
            Several organisations may disclose impacts from the same supplier, each with its own response.
            Separate events at one organisation can appear more than once.
          </p>
          <h3>How we check reports</h3>
          <p>
            Each entry links to its evidence. We prioritise organisations, government agencies, regulators and
            ASX disclosures, supplemented by reporting from outlets including ABC, SBS and iTnews. Confirmed
            means the event is acknowledged or substantiated. Suspected means the evidence is incomplete.
            Unverified claims are never counted as confirmed.
          </p>
          <p>
            Personal data exposure is a separate finding. Confirmed requires evidence of access, loss or
            disclosure. Possible covers an identified risk, unknown indicates insufficient detail, and no
            evidence reflects the source’s findings to date. Listed categories may vary between individuals.
          </p>
          <p>
            The register includes adapted records and credited headlines from{' '}
            <External href={ausData}>Aus Data Breaches</External> under{' '}
            <External href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</External>. Grade A
            indicates confirmation by an organisation or regulator. Grade B relies on reporting of an official
            statement. We normalise categories, remove overlaps and assess exposure separately.
          </p>
          <h3>Dates, geography and estimates</h3>
          <p>
            Charts use the recorded public report date, which can be later than the first disclosure,
            discovery or incident. Recent periods use Sydney dates, including today. Older coverage is less
            complete. Status reflects the cited report. Verified dates on adapted records show the catalogue
            check, with the upstream review date listed separately.
          </p>
          <p>
            The map counts an incident in each specifically identified jurisdiction. National and unspecified
            cases have no pin. We omit missing population estimates, account counts and file counts from
            comparisons. A person can appear in several incidents.
          </p>
          <p>
            Official{' '}
            <External href="https://www.oaic.gov.au/privacy/notifiable-data-breaches/notifiable-data-breach-statistics-dashboard">
              OAIC statistics
            </External>{' '}
            are a separate series of notifications. See <a href="#statistics">statistics</a> for the
            publication behind each period. Email checks use{' '}
            <External href="https://xposedornot.com/api_doc">XposedOrNot</External> and are never added to the
            register.
          </p>
          <details>
            <summary>Browse sources for every incident</summary>
            {incidents.map((r) => (
              <div key={r.id} className="source">
                <a href={'#incident/' + r.id}>
                  {r.organisation} · {displayDate(r.disclosed)}
                </a>
                <div className="flex flex-wrap gap-x-3">
                  {r.sources.map((s) => (
                    <External href={s.url} key={s.url}>
                      {s.publisher}
                    </External>
                  ))}
                </div>
              </div>
            ))}
          </details>
        </article>
        <aside className="panel prose">
          <h2>Collection status</h2>
          <p>
            GitHub Actions checks feeds every six hours. Only qualifying structured records can publish
            automatically. New candidates and revisions go to review. Failed checks retain the last valid
            data. OAIC reporting periods are reviewed manually.
          </p>
          {checks.map((s) => (
            <div key={s.name} className="source">
              <External href={s.url}>{s.name}</External>
              <small>Last success · {displayDate(s.success, true)}</small>
              {s.error && <small>Check failed · {s.error}</small>}
            </div>
          ))}
          <h3>Corrections & contributions</h3>
          <p>
            Include a public disclosure URL, organisation, date and the change you suggest. Never submit
            personal or leaked information.
          </p>
          <p>
            <External href={repo + '/issues/new'}>Suggest a report or correction</External>
          </p>
          <p>
            <External href={repo + '/blob/main/docs/corrections.md'}>Significant corrections</External>
          </p>
          <p>
            <External href={repo + '/commits/main/src/data'}>Data change history</External>
          </p>
          <p>
            <External href={repo}>Source code · MIT</External>
          </p>
          <p className="note">
            ACSC warnings link to ASD publications. Map outlines adapted from public-domain Natural Earth.
            Third-party material retains its original rights. <a href="#privacy">Privacy & security</a>
          </p>
        </aside>
      </div>
    </>
  )
}
