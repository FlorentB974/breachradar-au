# Significant corrections

The [data commit history](https://github.com/FlorentB974/breachradar-au/commits/main/src/data) records changes and source updates.

## 18 December 2026 · Service NSW and NSW TrainLink

- Service NSW’s email compromise was public by [14 May 2020](https://www.itnews.com.au/news/service-nsw-hit-by-email-compromise-attack-548134), earlier than the 28 May update previously used. The [Privacy Commissioner](https://www.ipc.nsw.gov.au/news-events/statements/privacy-commissioner-statement-service-nsw-cyber-incident-december-2020) reported a reduction in scope. [Service NSW](https://www.service.nsw.gov.au/services/cyber-security/service-nsw-cyber-incident) revised the estimate from up to 186,000 customers to about 104,000. The overall figure remains unknown because staff records were involved too.
- A [NSW Privacy Commissioner notice](https://www.ipc.nsw.gov.au/news-events/statements/transport-nsw-investigate-possible-breach-and-privacy-commissioner-urges-people-be-vigilant) led to a previously missing 2016 TrainLink report. The [initial warning](https://www.transport.nsw.gov.au/sites/default/files/media/documents/2017/160527-nsw-trainlink-investigates-security-compromise.pdf) prompted further investigation. The [2 June outcome](https://www.itnews.com.au/news/no-data-stolen-in-hack-nsw-transport-420376) supports the “No evidence” classification for exposure.

## 18 December 2026 · People affected

We reviewed the 38 reports that had a numeric total or Australian estimate before the December additions. Where the only figure counted warnings, email addresses or one part of a larger incident, the summary now explains the figure and the overall total is blank. The underlying incidents remain confirmed.

| Incident | Previous figure | Correction and evidence |
| --- | --- | --- |
| adb-2023-fiig-securities | 18,000 people | [ASIC](https://www.asic.gov.au/about-asic/news-centre/find-a-media-release/2026-releases/26-021mr-asic-action-sees-fiig-securities-ordered-to-pay-25-million-over-cyber-security-failures) confirmed theft of client information. About 18,000 clients received warnings of possible exposure. |
| adb-2023-nissan-oceania | 100,000 people | [NSW Government](https://www.nsw.gov.au/departments-and-agencies/id-support-nsw/learn/data-breaches/data-breach-announcements/nissan-data-breach) reported a provisional notification list that still needed duplicate names removed. |
| adb-2024-western-sydney-university | 7,500 people | [Western Sydney University](https://www.westernsydney.edu.au/news/cyber-incident) notified about 7,500 people about Office 365 in May. The investigation later identified access to Isilon storage with no overall headcount. |
| adb-2023-meriton | 1,889 people | [Meriton’s update](https://www.itnews.com.au/news/meriton-struck-by-limited-data-breach-592715) described nearly 1,900 notices to guests and employees. |
| adb-2021-queensland-police-service-firearms-email | 1,200 people | [Queensland Police](https://www.abc.net.au/news/2021-01-14/qld-police-apologises-to-gun-owners-over-mass-data-breach/13057608) reported more than 1,200 email addresses. The number of distinct recipients is unclear. |

Five other reports needed more context about who was affected.

- [Western Sydney University](https://www.westernsydney.edu.au/news/cyber-details/april-15-2025) identified about 10,000 individuals in the 2025 single sign-on incident. Most were current or former students. We corrected the description of the whole group as students in `adb-2025-western-sydney-university-single-sign-on`.
- [icare](https://www.itnews.com.au/news/nsw-public-insurer-icare-privacy-bungle-hits-193000-people-580819) told iTnews the reports contained information about 193,000 workers. We revised `adb-2022-icare-nsw` from 192,000 to 193,000 and clarified that claims costs and policy numbers were involved. The insurer excluded personal financial information.
- [Kinatico](https://announcements.asx.com.au/asxpdf/20261127/pdf/0774zl1023pfpc.pdf) identified 320 people across three groups. We clarified in `adb-2026-kinatico-cited` that passport or licence numbers were involved for 19 of them.
- [QUT’s updated figures](https://www.abc.net.au/news/2023-02-03/qut-cyber-attack-university-staff-students-affected/101929302) distinguish the 11,405 affected students and employees from the 3,820 people whose tax file numbers were exposed. We added this distinction to `adb-2022-queensland-university-of-technology`.
- [DFAT](https://www.abc.net.au/news/2020-10-01/dfat-email-fail-addresses-australians-overseas-coronavirus/12719804) confirmed that 2,727 Australians were affected. We filled in the previously unknown Australian count in `adb-2020-dfat-stranded-australians`. It covers the same people as the total.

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
