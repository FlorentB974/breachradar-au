# BreachRadar AU

[Open the dashboard](https://florentb974.github.io/breachradar-au/) · [Explore incidents](https://florentb974.github.io/breachradar-au/#incidents) · [Check your exposure](https://florentb974.github.io/breachradar-au/#check) · [Suggest a correction](https://github.com/FlorentB974/breachradar-au/issues/new)

BreachRadar AU is an independent, public-interest register of cyber incidents affecting Australian organisations and individuals. A confirmed attack does not establish that personal information was exposed. Each record separates these findings and links to the evidence.

The dashboard shows disclosure trends, geographic coverage, industries and attack categories. The explorer supports shareable filtered views, stable incident links, timelines, sources and recovery guidance. Official OAIC notification totals, ACSC warnings and global personal email lookups each have separate views and scopes.

[Data quality](https://florentb974.github.io/breachradar-au/#quality) shows the coverage of published reports, known supplier links, searchable listings, source health and [outstanding reviews](https://github.com/FlorentB974/breachradar-au/issues/1). Try the [Yotpo reports](https://florentb974.github.io/breachradar-au/#incidents?event=yotpo-2026) to see how one supplier event can affect multiple organisations and brands.

## Run locally

Use Node.js 24 and npm. No account, API key, backend or environment file is required.

```sh
npm ci
npm run dev
```

Open the local URL ending in `/breachradar-au/`. Vite serves that same path in development and production. Fragment routes keep deep links working on GitHub Pages without rewrites.

| Command | Purpose |
| --- | --- |
| `npm run validate` | Check all public datasets, source links' format, duplicates and reviewed source fingerprints |
| `npm run typecheck` | Run strict TypeScript checks |
| `npm run lint` | Run ESLint on the app, tooling and tests |
| `npm test` | Run offline Vitest tests of the register, email client, collection and issue handling |
| `npm run build` | Validate data, type-check and bundle the site to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npx playwright install chromium` | Install the test browser once |
| `npm run e2e` | Test a production build on desktop, tablet and mobile, including automated axe checks |
| `npm run links` | Check reviewed public URLs over the network and save a local report in `.cache/links.json` |
| `npm run collect` | Refresh feeds, validate candidates and prepare an ignored local review draft |
| `node scripts/collect.mjs --preview` | Inspect discovery and the review draft without changing published data |
| `node scripts/coverage.mjs` | Recheck reviewed event links against the public XposedOrNot catalogue |

Run the build before browser tests. To check a deployment of this revision, set `PLAYWRIGHT_BASE_URL` to the full HTTPS Pages URL with a trailing slash. Browser tests intercept exposure requests with synthetic fixtures. They do not send email addresses to the provider. A fixture demonstrates app behaviour, never a real exposure. External link checks are manual because network outages, exclusions and publisher bot controls are common. A successful status alone cannot establish relevance. Only run them with reviewed URLs.

## Architecture and deployment

- React, strict TypeScript, Tailwind CSS, Lucide and Recharts build into a static site. Fonts, styles, icons, data and map geometry are self-hosted. The app has no server process or runtime secret.
- [Register functions](src/register.ts) compute metrics from disclosure dates, preserve missing counts and combine filters. [Data model](docs/data-model.md) documents the JSON schema, sources and limitations. [Historical](docs/history.md) and [recent](docs/recent.md) research notes explain the curated records.
- [Monitoring](docs/collection.md) runs every six hours, at minute 17 UTC. GitHub schedules can be delayed. New ambiguous reports are sent to one rolling issue for review. A failed source retains its previous snapshot and last successful check. A fresh check may find no new information.
- [Discovery](docs/discovery.md) examines issuer announcements, company news, government publications and reporting. Only a new grade A structured record with matching primary evidence can publish automatically. Changed disclosures and personal impact claims require a reviewer. A daily [public catalogue comparison](docs/xposedornot.md) checks which previously reviewed incidents support email searches.
- [Actions](.github/workflows/pages.yml) verifies pull requests and pushes to main. Only main deploys. The scheduled or manual refresh records validated source status and accepted changes, then tests and deploys that revision within the same workflow. This avoids relying on a second workflow triggered by a bot commit.
- To deploy a fork, enable GitHub Pages with GitHub Actions as the source, enable issues and allow the workflow its declared permissions for data commits, review issues and Pages. Update the base path in Vite and Playwright, the project links and the privacy reporting destination for a different repository. The **Run workflow** control lets a maintainer redeploy with or without a refresh. Check Actions logs, the Pages URL and the collection status after a run.

## Privacy and security

[Email checks](docs/xposedornot.md) use the free [XposedOrNot](https://xposedornot.com/) public service for this non-commercial application. The visitor explicitly submits their own full email address directly to the provider over HTTPS. No results, addresses, tracking identifiers or analytics are saved by BreachRadar. The provider can see the query and IP address. Use the [privacy page](https://florentb974.github.io/breachradar-au/#privacy) for details. A negative result means no public matches in the queried data. Protected and unknown breaches can be absent.

For vulnerabilities, use [private reporting](SECURITY.md). For other changes, see [Contributing](CONTRIBUTING.md).

The incident explorer uses shareable URL fragments for ordinary search terms and filters. It rejects email-like terms and removes address-bearing filters from incoming links. Avoid entering private information in public searches or issue reports.

## Coverage and reuse

- This is a selection of public disclosures. Several organisations may report impacts from one supplier. Dates can reflect the first located public report. News coverage, disclosure thresholds and source availability change over time. The register cannot measure the actual national attack rate.
- Data and credited headlines adapted from [Aus Data Breaches (ausdatabreaches.com)](https://ausdatabreaches.com/data/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes include filtering, deduplication, summaries, classifications, source selection and recovery steps. OAIC notification totals © Commonwealth of Australia, CC BY 4.0, adapted via the same dataset. See [official OAIC reporting](https://www.oaic.gov.au/privacy/notifiable-data-breaches/notifiable-data-breach-statistics-dashboard).
- Alert titles and links come from the [Australian Cyber Security Centre](https://www.cyber.gov.au/alerts-and-advisories). Source documents and third-party information retain their rights. XposedOrNot [terms](https://xposedornot.com/terms) apply to API use. The site does not redistribute the provider’s database.
- Map outlines adapted from [Natural Earth](https://www.naturalearthdata.com/), public domain. [Inter](public/inter-license.txt) uses the SIL Open Font License. The [MIT licence](LICENSE) covers original project code. It does not relicense third-party data, brands or services.

Future work includes more historical disclosures, additional machine-readable regulator feeds where permitted, independent evidence reviews and assistive-technology testing with users.
