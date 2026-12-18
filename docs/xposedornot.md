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

Only searchable public entries are eligible. The client discards raw descriptions, paste contents, references and logos. Where possible it builds a link to the [provider’s breach directory](https://xposedornot.com/xposed) using a safe identifier. The date is usually a year. Data categories and password indicators describe the incident and may vary by individual. The risk label comes from XposedOrNot and is suppressed when rows are withheld. An Australian indicator means the listed domain ends in `.au`. It cannot establish an individual's location, citizenship or inclusion in an Australian report.

Run `npm test -- tests/xon.test.ts` to exercise the response, privacy and rate-limit cases offline.
