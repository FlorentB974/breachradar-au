# Contributing

For a correction or missing report, [open an issue](https://github.com/FlorentB974/breachradar-au/issues/new) with the organisation, incident link or ID, a dated public source and the specific change. Do not post personal records, emails to customers, screenshots containing identifiers, credentials, leaked archives or links to stolen material. For a site vulnerability use [private reporting](SECURITY.md).

## Change a record

1. Search the register by organisation, aliases, supplier, incident date and source URL. Prefer updating the existing record. Keep permanent IDs stable.
2. Read the organisation or regulator notice. Seek independent corroboration. Establish Australian relevance, distinguish a confirmed incident from exposure, and preserve uncertainty. Never infer victims from a file, account or record count.
3. Follow the [data model](docs/data-model.md) and [review procedure](docs/collection.md). Use a new slug in the applicable JSON array, cite direct HTTPS links and write a short original summary. Keep licensed source credit. Supply practical advice using official guidance.
4. For significant corrections document the previous claim, replacement, date, rationale and source in [the correction log](docs/corrections.md). Update the timestamps and link the issue in the pull request.
5. Run `npm run lint`, `npm test`, `npm run build` and `npm run e2e`. Verify the links manually. Include test results and the evidence in the pull request. Never include real lookup requests or results.

Link reports only when evidence supports the same supplier event. Use `src/data/events.json` and add brand names under the relevant report’s `aliases`. Review the [discovery queue](https://github.com/FlorentB974/breachradar-au/issues/1) for corroborating sources. Follow [the review procedure](docs/collection.md) to retire a lead or confirm an impact. Only add a [searchable mapping](docs/xposedornot.md) after matching the actual breach across both sources. A name or domain alone is insufficient.

## Change code

Branch from main. Keep runtime dependencies small. Preserve subpath routing, both themes, keyboard access, CSP and the separation between public collection and personal checks. Use fictional examples under reserved domains for tests. Check desktop and narrow screens. Describe accessibility, data or privacy implications in the pull request.
