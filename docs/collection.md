# Updating the public register

Run `npm run collect` from the repository root, then `npm run validate`. To refresh warnings and source status while keeping the incident register and accepted fingerprints unchanged, use `node scripts/collect.mjs --preview`. Both commands write an ignored local draft at `.review.json`. Neither command posts to GitHub.

## What changes automatically

- [Aus Data Breaches (ausdatabreaches.com)](https://ausdatabreaches.com/data/) publishes the [JSON catalogue](https://ausdatabreaches.com/data/breaches.json) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). BreachRadar AU normalises labels, dates and counts, adds action guidance, and retains links to the original entries. Aggregate and individual counts have different units. Only documented counts of people can populate the affected population.
- The collector compares incoming records with the SHA-256 fingerprints in `scripts/fingerprints.json`. A new grade A report must pass [the eligibility checks](../scripts/catalogue.mjs), schema validation and duplicate checks. A disclosure dated on the first of the month needs human review because the original date may have only month or year precision.
- The direct HTTPS link to an approved regulator must return HTTP 200. The document text must contain the organisation’s name after ignoring case, whitespace and punctuation. A failed match goes to review. Even a matching page cannot establish the extent of exposure, so automatic additions start with **Unknown** personal data exposure.
- Existing records stay in place when upstream details change or disappear. New grade B or C reports, possible duplicates, developing stories and reports that fail the automatic checks go to review. A run attempts up to ten new regulator checks. Additional candidates stay in the review queue.
- [ACSC alerts](https://www.cyber.gov.au/rss/alerts) and [ACSC advisories](https://www.cyber.gov.au/rss/advisories) update separate portions of `src/data/alerts.json`. Only the title, publication day, category and official link are retained. Warnings never create incidents. Each successful refresh reflects the current feed window.
- [OAIC dataset metadata on data.gov.au](https://data.gov.au/data/dataset/notifiable-data-breaches-ndb-scheme) triggers review when the package or its resources change. Published notification totals in `src/data/oaic.json` are updated by hand. The metadata baseline checked on 18 December 2026 covered the July–December 2025 workbook. Newer OAIC announcements may precede that dataset.

## Other sources evaluated

The project links individual government, corporate, regulator and news notices after review. The NSW Government advertises a paginated article sitemap but its [robots policy](https://www.nsw.gov.au/robots.txt) excludes query parameters. Those pages are excluded from ingestion. [Have I Been Pwned](https://haveibeenpwned.com/TermsOfUse) permits some catalogue reuse while restricting substantially similar services. This site uses XposedOrNot alone for individual checks and does not import the HIBP catalogue. No visitor addresses enter source discovery.

## Failures and recovery

The collector identifies itself as `BreachRadarAU/1.0`, checks robots rules, spaces requests by host, rejects redirects and limits response sizes and request time. It rejects unsafe XML declarations and unexpected feed links. If a source fails, its existing data and last successful timestamp remain available. Check `src/data/collection.json` for the latest attempt, successful check and any error per source. Check times are in UTC. A successful fetch does not establish that the publisher has released new information.

Run `npm test -- tests/collect.test.mjs` for offline checks of the automated decisions, failed refreshes and issue handling. The collector uses public sources only. It never submits an email address or queries the personal exposure service.

## Reviewing changes

The GitHub Actions review step runs `node scripts/review.mjs` using the GitHub CLI with `GH_TOKEN` and issue write access. It maintains one bot-owned issue. Entries contain validated source IDs, fixed links, short reasons and hashes. The issue stays untouched when the list is identical or the catalogue or OAIC check failed. It closes when the complete list is empty and reopens for a changed list. Keep review notes in comments because the bot maintains the description.

1. Read the primary disclosure, check for existing entries and verify dates, affected population, exposure and any Australian connection separately. If evidence is insufficient, leave the item pending.
2. Apply any justified correction or addition to the curated data. Use the official OAIC publication when updating a reporting period. Investigate a disappearing entry before deciding whether the original evidence still supports it.
3. After review, copy the checked hash from `.review.json` to its matching key in `scripts/fingerprints.json`. Use the `oaic` key for dataset metadata. For a confirmed removal, remove the old fingerprint only after resolving the register entry. A deliberately excluded report can also be acknowledged by hash. Future source changes will prompt another review.
4. Run validation and tests. Review the changes to the register and fingerprints together before committing. Never commit the local draft.
