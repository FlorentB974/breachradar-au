# Public data model

The executable [JSON Schemas and validation rules](../scripts/schema.mjs) are validated with Ajv and ajv-formats. Run `npm run validate` before publication. The site consumes UTF-8 JSON under `src/data`. Dates are ISO calendar dates as reported, timestamps are ISO instants with offsets. Empty values are explicit nulls or empty lists. A missing quantity never means zero.

## Incidents

The register concatenates `history.json` (curated disclosures through 2024), `recent.json` (curated disclosures from 2025 onward) and `catalogue.json` (adapted and reviewed open records). All three are arrays using one schema. The baseline uses reviewed A and B entries with working evidence links. Entries covered by curated reporting, unresolved links and ambiguous scope were excluded. Fingerprints include baseline records that were considered but excluded. Later material changes return to review.

| Field | Meaning |
| --- | --- |
| id | Stable, unique lower-case slug. The incident link is `#incident/<id>`. |
| organisation, website, industry, country | Organisation or group, optional official HTTPS site, sector and country if supported. Australian relevance does not establish domicile. |
| aliases | Optional alternative names, abbreviations and brands relevant to this specific report. Search ignores case, spaces and punctuation. An alias helps find the report without creating another incident or implying every customer of a brand was affected. |
| state, states | Optional single jurisdiction and optional list of specifically reported Australian jurisdictions. Each specified state gets a map count. National and unspecified records contribute to totals only. |
| type | Primary mechanism where identified, otherwise an event classification. The schema lists supported categories. |
| incidentDate, discovered, disclosed | Occurrence, discovery and documented public disclosure or report. Only the report date is required. Use YYYY-MM-DD for precise days. For adapted occurrence dates, retain YYYY-MM or YYYY when upstream first-day placeholders make precision uncertain. Unknown dates stay null. Require a dated report before publishing an ambiguous disclosure day. |
| status | Resolved, Contained, Investigating or Unknown at the time of the cited report. |
| verification | Confirmed for a supported event, Suspected for incomplete evidence, Unverified for an unsubstantiated claim. Claims require editorial review. |
| exposure | Confirmed for evidence of personal information access, disclosure or loss, Possible for risk, No evidence if explicitly reported, Unknown when unclear. Confirmation requires a confirmed event. |
| affected, australians | Reported estimates of individuals overall and separately in Australia, where supported. Some are rounded. No inference from records, credentials, files, households or units with possible duplicates. Never sum these fields. |
| data, summary, actions | Potentially involved data categories, independently written impact and recovery steps. Categories may apply to different subsets of affected individuals. |
| statement, sources | Optional direct notice and at least one object containing title, publisher, HTTPS url, publication date or null, and kind. Disclosure identifies supporting documents of unspecified publisher category. |
| verifiedAt, updatedAt | Latest evidence or catalogue verification and record revision. For imported records these describe local review and transformation. |
| credit | Optional grade and source review date for Aus Data Breaches. A means the upstream editor found organisation or regulator confirmation. B means reporting with an official statement. Source titles retain original attribution. |
| needsImpactReview | Present and true for automatic additions until an editor checks the impact. Exposure must remain unknown and population and data categories empty during this stage. |

The unit is a reportable organisation and event pair. Merge duplicate coverage across different dates, spellings and publishers. Automated checks reject duplicate IDs and matching organisation and disclosure dates. Human review handles aliases, affiliated companies, multi-stage attacks and supplier overlap.

## Other datasets

- `events.json` links a supplier and service to a stable event ID, a source URL and at least two report IDs. The validator rejects dangling references and double membership. Search includes supplier and service names. For a filtered selection, each linked set counts once, even if only one of its reports matches. Unlinked reports count individually. Further overlap is possible.
- `coverage.json` describes [reviewed XposedOrNot mappings](xposedornot.md), report IDs without a named match and the last successful comparison. Remaining IDs have unknown coverage. A failed run suppresses links. No query addresses, results or provider catalogue dump are stored.
- `quality.json` holds per-index scan totals, numbers awaiting review, checks of primary evidence and rotating statement counts. A failed scan has a null result. Coverage bars use all register reports as their denominator. A separate Australian estimate may overlap the overall estimate. Different source domains may cite the same original.
- `scripts/monitor.json` keeps unresolved links, reviewed exclusions, pending catalogue items and statement hashes. This file stays outside the browser bundle. See [collection](collection.md) for how to reconcile it with the public counts.

- `alerts.json` holds the kind, original title, date and URL for each ACSC feed item.
- `oaic.json` stores the period label, inclusive start and end dates, number of notifications and publication URL. Six-month periods begin with July–December 2019. They track notifications to the OAIC across causes, including errors. They do not estimate named incidents or individuals. The latest launch period is [January–June 2026](https://www.oaic.gov.au/news/media-centre/large-scale-data-breaches-on-the-rise%2C-latest-oaic-statistics-reveal).
- `collection.json` stores source name, URL, last check, last success and any error. The overview uses the incident catalogue’s most recent successful fetch.
- `scripts/fingerprints.json` is a map of source IDs to SHA-256 content fingerprints for [collection and review](collection.md). No visitor inputs enter any dataset.

Trends use the public report date, inclusive rolling windows based on Sydney’s calendar, and separate calendar-month or calendar-year chart buckets including the current partial period. A zero on the chart means zero matching reports in the register. Reporting intensity and retrospective selection affect the series.
