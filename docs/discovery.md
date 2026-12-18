# Finding disclosures for review

[Discovery adapters](../scripts/discovery.mjs) look for public incident reports in six publisher indexes. A candidate is a URL and an optional publication date. It can point to a follow-up, a report about an overseas incident or a story covering several organisations. Review the linked statement and check for existing entries before drawing any conclusions about Australians or personal data.

| Publisher                                                                                | What the adapter reads                                                                |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [Alliance Aviation](https://www.allianceairlines.com.au/investor-centre/investor-centre) | Dated announcement links in the issuer’s investor centre. This covers one ASX issuer. |
| [Qantas newsroom](https://news.qantas.com/sitemap.xml)                                   | Qantas media releases and public responses                                            |
| [NSW Information and Privacy Commission](https://www.ipc.nsw.gov.au/sitemap.xml)         | Statements in the commission’s newsroom                                               |
| [Attorney-General’s Department](https://www.ag.gov.au/sitemap.xml)                       | Departmental publications                                                             |
| [iTnews](https://www.itnews.com.au/rss)                                                  | The Security RSS feed’s article identifiers, which omit tracking parameters           |
| [SmartCompany](https://www.smartcompany.com.au/information-technology/feed/)             | The technology RSS feed’s article links                                               |

The [ASX terms](https://www.asx.com.au/legals/terms-of-use.html) restrict automated access. The ASX adapter reads the issuer’s own index. It never requests the exchange’s website or the linked documents. The issuer’s filename supplies the release date. RSS timestamps use the Australian east coast calendar in `Australia/Sydney`. Unknown publication dates stay blank. Sitemaps describe modification dates, which can change on a routine edit.

## Scope and failure handling

The [manual review list](../scripts/access.mjs) excludes restricted hosts from both automated source reading and the link checker, even when a URL appears in a citation. Maintain it when reviewing new publishers. The dashboard reports feed health separately from any individual disclosures awaiting a successful recheck.

Each adapter calls the shared reader once for its fixed index. The reader checks robots rules, delays requests, refuses redirects and caps time and response size. Discovery limits the response to 512 KiB and rejects XML with entity declarations or a document type. A candidate must match its publisher’s exact HTTPS host and path pattern. Query strings, fragments and path traversal are excluded. The iTnews index itself has a fixed category selector.

The scanner matches incident terms in the article address or filename and deduplicates matching URLs. It discards titles, descriptions and other feed fields. It never fetches candidate pages, submits email addresses or processes breach records. A valid index with no incident links yields an empty list. An unreadable index or one with no recognisable publisher links reports a failure.

A short feed can roll over between checks. Releases with opaque filenames, notices sent only by email and incidents described without recognised terms can be missed. The first scan of a sitemap can also surface older statements. Use [the offline tests](../tests/discovery.test.mjs) to check parser changes with `npm test -- tests/discovery.test.mjs`. Before adding a source, review its access terms and test its public index through `createReader()`.
