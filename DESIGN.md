# BreachRadar AU interface

The register is designed for two tasks. Readers investigate a reported incident or check an address and decide what to do next. Keep the public record and the personal check visibly distinct. Use a direct email prompt on the homepage and keep the Privacy link in the footer. Name the service on the privacy page and credit the source once below any returned breach data.

## Visual system

The [theme variables](src/styles.css) are the source of truth. Use the active theme in charts, typography and controls. Inter is served from the site with tabular numerals. Main titles use 2rem on desktop, section headings 1.13rem, and narrative copy has a reading measure of about 74 characters.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| --bg | #080f1c | #f3f6fb | Page |
| --panel | #101b2d | #ffffff | Data surfaces |
| --text | #f2f6ff | #0d1c34 | Headings and values |
| --body | #cad6e8 | #314563 | Text |
| --link | #66baff | #095bab | Links and selection |
| --blue | #459aff | #1968d1 | All reports |
| --teal | #25d5c3 | #008172 | Confirmed exposure trend |

Use the circular sweep in the [radar mark](public/radar.svg) and the geographic view. Map labels are regional aggregates. They must not imply exact incident coordinates. The selected region is also a link to filtered records. Trend lines show reports by date. Keep exposure and incident counts distinct in the legend. Preserve the data table alternative on the statistics page.

## Layout and interaction

The desktop canvas tops out at 1296px. A narrow navigation layout starts at 1119px. Below 801px the dashboard stacks charts and details, with two metrics per row. At compact widths the register switches from a table layout to labelled link rows. Keep status text visible in both colour modes and use red or amber only as redundant cues.

Provide keyboard focus rings, labelled controls, reduced motion, a skip link and persistent routes. Sensitive input and results are excluded from share links. Verify at desktop, tablet and phone sizes after changing the map, chart or register. Check long organisation names, the unknown state, empty filters and denied requests.
