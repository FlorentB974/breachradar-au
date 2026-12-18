# Significant corrections

The [data commit history](https://github.com/FlorentB974/breachradar-au/commits/main/src/data) records changes and source updates.

## 18 December 2026 · Woolworths Group

The register originally covered only the [4 December customer database breach](https://www.woolworthsgroup.com.au/content/dam/wwg/investors/asx-announcements/2026/3163316.pdf) under `woolworths-customer-database-2026`. Woolworths identified a [second incident on 8 December](https://announcements.asx.com.au/asxpdf/20261208/pdf/077ly3k78h6261.pdf) and [confirmed the distinction on 14 December](https://announcements.asx.com.au/asxpdf/20261214/pdf/077t1md67r9rgq.pdf). We added `woolworths-systems-2026` for that disruption. Additional personal data exposure remains unknown. The original database held about 14 million records, and the company had yet to establish how many people were affected. Neither report assigns a headcount.

## 18 December 2026 · Initial register review

The [upstream data dictionary](https://ausdatabreaches.com/data/) uses the first day when only the month or year is known. We reduced the precision of 35 imported occurrence dates accordingly. Public report dates below use dated publications instead of first-day placeholders. The report date can be later than the original notice. Newly collected first-day disclosure dates require review.

| Incident | Previous date | Revised report and supporting source |
| --- | --- | --- |
| adb-2023-sa-health-personify-care | 2023-10-01 | [2023-10-30](https://www.itnews.com.au/news/sa-patient-health-info-deleted-in-third-party-app-breach-601811) |
| adb-2026-ms-plus | 2026-12-01 | [2026-12-15](https://theaussiecorporate.com/blogs/pickandscrollnews/funraisin-data-breach-charities-black-dog-institute-donors) |
| adb-2026-ofx | 2026-10-01 | [2026-10-07](https://www.cyberdaily.au/security/14269-asx-listed-fintech-firm-discloses-cyber-incident-impacting-client-data) |
| adb-2025-hertz | 2025-04-01 | [2025-04-15](https://www.cyberdaily.au/security/11985-exclusive-hertz-australia-confirms-australian-customers-impacted-by-global-hertz-data-breach) |
| adb-2020-ri-advice-group | 2020-08-01 | [2020-08-21](https://www.asic.gov.au/about-asic/news-centre/find-a-media-release/2020-releases/20-191mr-asic-commences-proceedings-against-ri-advice-group-pty-ltd-for-alleged-failure-to-have-adequate-cyber-security-systems) |
| adb-2019-optus-white-pages | 2019-10-01 | [2019-10-25](https://www.itnews.com.au/news/optus-snafu-prints-50k-private-mobile-numbers-in-white-pages-532976) |
| adb-2018-tasmanian-electoral-commission | 2018-07-01 | [2018-07-02](https://www.itnews.com.au/news/tasmanian-voters-caught-in-data-breach-496443) |
| adb-2026-prosura | 2026-01-01 | [2026-01-07](https://www.cyberdaily.au/security/13055-rental-car-insurer-prosura-confirms-cyber-incident-as-alleged-threat-actor-contacts-victims) |
| adb-2023-qimr-berghofer-qskin | 2023-03-01 | [2023-03-20](https://www.itnews.com.au/news/medical-research-institute-suffered-november-data-breach-592269) |
| adb-2020-btc-markets | 2020-12-01 | [2020-12-02](https://www.itnews.com.au/news/btc-markets-exposes-customer-names-emails-in-botched-blast-send-558443) |
| adb-2019-australian-catholic-university | 2019-06-01 | [2019-06-18](https://www.itnews.com.au/news/australian-catholic-university-breach-nets-staff-details-526849) |
| adb-2019-melbourne-heart-group | 2019-02-01 | [2019-02-21](https://ia.acs.org.au/article/2019/melbourne-hospital-hacked--15-000-files-impacted.html) |
| adb-2019-vic-premier-and-cabinet-directory | 2019-01-01 | [2019-01-02](https://www.itnews.com.au/news/vic-govt-employee-directory-accessed-by-unauthorised-party-517421) |

SA Health's former date preceded the incident. The reported deletion of a folder did not establish that someone had copied the information. We retained possible exposure. The [QSkin report](https://www.itnews.com.au/news/medical-research-institute-suffered-november-data-breach-592269) qualified the risk to study participants. We changed confirmed exposure to possible for adb-2023-qimr-berghofer-qskin and removed the figure of 1,128 from confirmed population comparisons.

For each significant correction, record its date, incident ID, previous statement, corrected statement, reason, supporting public URL, and issue or pull request when available. Keep personal information out of this log.
