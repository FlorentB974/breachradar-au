# XposedOrNot email checks

Reviewed 18 December 2026. BreachRadar AU uses XposedOrNot for a single public email lookup when the user submits the form. It does not check passwords or verify ownership of a mailbox. Only check your own address or one you have permission to check.

## Conditions of use

[XposedOrNot’s terms, sections 4–6](https://xposedornot.com/terms) permit a free tool that earns no revenue, gives clear credit to XposedOrNot and observes the published limits. A paid product, client service or other revenue-generating use requires a commercial plan. Treat any monetisation as a reason to revisit this integration before launch. Keep the provider attribution visible with results. Do not bulk collect or redistribute the raw data, bypass controls, or imply endorsement. The [API repository’s software licence](https://github.com/XposedOrNot/XposedOrNot-API) does not grant unrestricted rights to the hosted service or its data.

## Endpoint checks

Each check sent an HTTPS GET to `api.xposedornot.com` with `Origin: https://florentb974.github.io`, no key and no cookies. Both email requests used only `breachradar@example.invalid`. All four returned HTTP 200 with JSON content type and `Access-Control-Allow-Origin: *`. This permits a direct browser request without credentials. Availability and headers can change.

| Path | Observed result | Published limits per IP for this endpoint |
| --- | --- | --- |
| `/v1/check-email/{email}` | An error field saying the address was not found and a null email | 2/second, 25/hour, 100/day |
| `/v1/breach-analytics?email={email}` | Empty site summary, null breach and paste details and metrics, zero paste count | 2/second, 25/hour, 100/day |
| `/v1/breaches` | Public catalogue response, 653,111 bytes by content length. Body discarded | 2/second, 50/hour, 100/day |
| `/v1/metrics` | Aggregate counts and last addition time | 5/minute, 50/hour, 100/day |

The [API guide](https://xposedornot.com/api_doc) and [repository](https://github.com/XposedOrNot/XposedOrNot-API#rate-limits--api-access) document these endpoints. [Swagger](https://api.xposedornot.com/docs) links to an [OpenAPI description](https://api.xposedornot.com/openapi.json) that omits metrics and describes the analytics detail collection as an array. The API guide and [provider’s analytics code](https://github.com/XposedOrNot/XposedOrNot-API/blob/master/services/analytics.py) instead show an object with a `breaches_details` array or a null result. The client follows the latter and rejects unknown shapes. Positive tests use synthetic fixtures. No real mailbox was queried for this investigation.

## Deployed origin verification

On 18 December 2026 Chromium loaded [the public Pages site](https://florentb974.github.io/breachradar-au/) over HTTPS and could read JSON from all four endpoints without credentials. Each returned HTTP 200 and a wildcard CORS origin. The live form returned no public matches for a reserved example.invalid address. Its field cleared, the address was absent from the page URL, session storage stayed empty and local storage contained only the theme key. Positive and restricted results are tested offline with synthetic fixtures. Avoid using a real address in automated checks or reports.

## Implementation and limits

- [The client](../src/xon.ts) validates a subset of addresses supported by [the provider’s validator](https://github.com/XposedOrNot/XposedOrNot-API/blob/master/utils/validation.py). Some valid email addresses, including those with apostrophes or international characters, cannot be checked here. Each valid submission makes one analytics request. This supplies both exposure and context without a second transmission of the email. There is no proxy, key, token, background collection or automatic retry.
- The browser sends the full email in the encoded HTTPS query to XposedOrNot. Encoding is reversible. The provider and its infrastructure receive the address and IP. The browser can show the request in its network inspector. BreachRadar AU omits cookies and referrers, rejects redirects, requests no browser caching and does not log or persist the address or results.
- XposedOrNot’s [privacy policy](https://xposedornot.com/privacy) and [transparency report](https://xposedornot.com/transparency) describe in-memory query handling, security logs, rate limiting and privacy controls. These are provider statements. Both email responses advertised `Cache-Control: max-age=691200, must-revalidate` and the [API implementation](https://github.com/XposedOrNot/XposedOrNot-API/blob/master/api/v1/breaches.py) includes result caching. The app cannot guarantee that upstream systems never cache a response or that the data is current.
- Each page keeps up to 100 request timestamps in memory. It enforces the three analytics limits locally. Devices and tabs may share an IP, so the service can throttle earlier. HTTP 429 pauses lookups for the supplied delay in seconds or 60 seconds locally if none is available. Wait for the applicable quota to reset before trying again.
- The 12-second timeout, cancellation, unavailable service, invalid input, restricted results, malformed replies and throttling are distinct from a negative. A 404 can also indicate validation or processing failure. If access fails, users can visit [XposedOrNot](https://xposedornot.com/) themselves without an email in the link.

## Interpreting results

Only the documented empty analytics response means **no public match found**. Privacy Shield can produce that same response. Unreported breaches, sensitive data and geographic or legal restrictions further limit coverage. No result can establish that an address is safe.

Only searchable public entries are eligible. The client discards raw descriptions, paste contents, references and logos. Where possible it builds a link to the [provider’s breach directory](https://xposedornot.com/xposed) using a safe identifier. The date is usually a year. Data categories and password indicators describe the incident and may vary by individual. The risk label comes from XposedOrNot and is suppressed when rows are withheld. **Australian domain** means a domain ending in `.au`. **Australian register** means a reviewed event link. Neither label can establish a person’s location or citizenship.

## Comparing public incidents with the email check

The scheduled task runs `node scripts/coverage.mjs` separately from personal checks. It makes one direct, credential-free request to the [documented public catalogue API](https://xposedornot.com/api_doc). This is a non-commercial API integration under [section 5 of the terms](https://xposedornot.com/terms). It does not crawl the API host, follow links, export a copy of the catalogue or transmit any user input. The [snapshot](../src/data/coverage.json) contains a check time, availability flag, reviewed linking keys and local IDs with no identified candidate. The provider may cache catalogue responses. The timestamp records the last successful comparison.

| Status | What the comparison establishes |
| --- | --- |
| Listed | A reviewer matched this event against the register’s sources. The public catalogue confirms its exact ID, domain and year, marks it searchable and verified, and does not flag it as sensitive. |
| No listing found | No candidate matched the normalised organisation, its known aliases or website domain against catalogue identifiers and domains. Different names, suppliers or combined datasets can hide a connection. |
| Unknown | A potential match is unresolved, the report was added after the comparison, the public listing changed or a check failed. |

All three describe incidents. None establishes who is in a dataset or whether a personal lookup would succeed. A failed or malformed response retains the previous snapshot and date, marks the check unavailable and disables result links until the next successful refresh. Never promote a name match automatically. Review the external event and its date against the register’s cited sources before updating the [mapping list](../scripts/coverage.mjs).

The browser compares each public email result with the bundled mappings. Only an exact breach ID, domain and year can reveal a local report alongside the provider’s result. Explicitly unverified rows cannot link. This comparison runs locally without an extra request. Australian report categories and actions appear separately and may add precautions to the general guidance.

- [XposedOrNot’s Canva listing](https://xposedornot.com/breach/Canva) uses `canva.com`. Its structured categories omit password hashes. [Canva’s 2019 incident notice](https://www.canva.com/help/incident-may24/) confirms that password hashes were accessed for accounts using password sign-in. A match to this event includes password reuse advice. It has no link to the separate 2026 feedback-tool incident.
- [DoorDash’s Australian disclosure](https://help.doordash.com/en-au/dashers/article/dx-november-2026-security-incident) confirms November discovery of an incident involving AI tools. [XposedOrNot’s 2026 listing](https://xposedornot.com/breach/Doordash-2026) describes the same event and estimates an October start. The comparison uses the year and leaves the register’s exact occurrence date unknown.

Run `npm test -- tests/xon.test.ts tests/coverage.test.mjs` to exercise the lookup, comparison, privacy and failure cases offline.
