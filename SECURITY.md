# Security policy

Report site vulnerabilities through [GitHub private vulnerability reporting](https://github.com/FlorentB974/breachradar-au/security/advisories/new). Include the affected page or commit, impact, and minimal reproduction steps using fictitious data. Never post a vulnerability, credentials, personal information or individual exposure results to public issues. Test only local copies. Please coordinate disclosure with the maintainer.

The supported release is the current main branch deployed to Pages. Client-side secrets, external scripts, analytics, credential collection and third-party proxies are outside the design. Inputs are rendered as text. Reviewed datasets require HTTPS, schema checks and a direct source. The CSP limits connections to the site and XposedOrNot. GitHub Pages limits control of response headers, so the site uses a meta policy. A meta policy cannot set frame-ancestors.

For personal recovery, use [the guide](https://florentb974.github.io/breachradar-au/#guide). For an issue specific to XposedOrNot or another publisher, use that provider’s own reporting process.
