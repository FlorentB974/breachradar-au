import { XMLParser } from 'fast-xml-parser'

const limit = 512 * 1024

// Only index URLs are requested. Never follow a link supplied by a feed or a sitemap.
const sources = [
  {
    name: 'Alliance Aviation ASX announcements',
    kind: 'ASX',
    url: 'https://www.allianceairlines.com.au/investor-centre/investor-centre',
    path: /^https:\/\/www\.allianceairlines\.com\.au\/docs\/default-source\/default-document-library\/20\d\d-\d\d-\d\d-[a-z0-9-]+(?:%20)?\.pdf$/,
    extract: announcements,
  },
  {
    name: 'Qantas newsroom',
    kind: 'Company',
    url: 'https://news.qantas.com/sitemap.xml',
    path: /^https:\/\/news\.qantas\.com\/(?:media-releases|qantas-responds)\/20\d\d\/[a-z0-9][a-z0-9-]*$/,
    extract: sitemap,
  },
  {
    name: 'NSW Information and Privacy Commission statements',
    kind: 'Government',
    url: 'https://www.ipc.nsw.gov.au/sitemap.xml',
    path: /^https:\/\/www\.ipc\.nsw\.gov\.au\/news-events\/statements\/[a-z0-9][a-z0-9-]*$/,
    extract: sitemap,
  },
  {
    name: 'Attorney-General’s Department publications',
    kind: 'Government',
    url: 'https://www.ag.gov.au/sitemap.xml',
    path: /^https:\/\/www\.ag\.gov\.au\/about-us\/publications\/[a-z0-9][a-z0-9-]*$/,
    extract: sitemap,
  },
  {
    name: 'iTnews Security',
    kind: 'Media',
    url: 'https://www.itnews.com.au/RSS/rss.ashx?type=Category&ID=32',
    path: /^https:\/\/www\.itnews\.com\.au\/news\/[a-z0-9][a-z0-9-]*-\d{5,9}$/,
    // The publisher supplies a clean article URL in guid. link includes tracking parameters.
    extract: (body) => rss(body, 'guid'),
  },
  {
    name: 'SmartCompany Technology',
    kind: 'Media',
    url: 'https://www.smartcompany.com.au/information-technology/feed/',
    path: /^https:\/\/www\.smartcompany\.com\.au\/(?:information-technology|retail|economy|business-news|industries)\/[a-z0-9][a-z0-9-]*\/$/,
    extract: (body) => rss(body, 'link'),
  },
]

// Compare raw strings before URL parsing could normalise a traversal or encoded separator.
export function isDiscoveryLink(sourceUrl, url) {
  const source = sources.find((s) => s.url === sourceUrl)
  return Boolean(source && typeof url === 'string' && url.length <= 400 && source.path.test(url))
}

function incident(url) {
  const slug = url.replace(/\/$/, '').split('/').at(-1).replaceAll('-', ' ')
  // Exclude policies, general commentary and enforcement follow-ups.
  if (
    /\b(?:code of conduct|code conduct|response plan|guidelines?|prevention|arrests?|disrupted by police|explained|what hackers do|petitions?)\b/.test(
      slug,
    )
  )
    return false
  return /\b(?:cyber ?(?:security )?(?:incidents?|attacks?|investigation|crisis)|breach(?:ed|es)?|hack(?:ed)?|ransomware|ddos|unauthorised access|(?:data|details|records) (?:accessed|exposed|stolen|leaked)|stolen [a-z0-9 ]*data)\b/.test(
    slug,
  )
}

function xml(body) {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(body)) throw new Error('Unsafe discovery XML')
  const parser = new XMLParser({
    processEntities: false,
    ignoreAttributes: true,
    parseTagValue: false,
    maxNestedTags: 16,
    isArray: (_, path) => path === 'rss.channel.item' || path === 'urlset.url',
  })
  return parser.parse(body, true)
}

function sitemap(body) {
  const items = xml(body)?.urlset?.url
  if (!Array.isArray(items) || items.length > 5000) throw new Error('Unexpected discovery sitemap')
  // lastmod only denotes an edit. It cannot establish when the disclosure was made.
  return items.map((item) => ({ url: item.loc, date: null }))
}

const publicationDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Australia/Sydney' })

function rssDate(stamp) {
  if (typeof stamp !== 'string') return null
  const match = /^[A-Z][a-z]{2}, (\d{1,2}) ([A-Z][a-z]{2} 20\d\d) \d\d:\d\d:\d\d (?:[+-]\d{4}|GMT)$/.exec(
    stamp,
  )
  // Date.parse can silently roll 31 February into March.
  if (
    !match ||
    !Number.isFinite(Date.parse(stamp)) ||
    new Date(match[1] + ' ' + match[2] + ' GMT').getUTCDate() !== Number(match[1])
  )
    return null
  // SmartCompany publishes UTC timestamps. Match its Australian readership's calendar.
  return publicationDay.format(new Date(stamp))
}

function rss(body, field) {
  const items = xml(body)?.rss?.channel?.item
  if (!Array.isArray(items) || items.length > 250) throw new Error('Unexpected discovery feed')
  return items.map((item) => ({ url: item[field], date: rssDate(item.pubDate) }))
}

function announcements(body) {
  const origin = 'https://www.allianceairlines.com.au'
  const page = body.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
  const items = []
  for (const [, href] of page.matchAll(/<a\s+href=["']([^"'<>]{1,400})["']/gi)) {
    const url = (href.startsWith('/') ? origin + href : href).replace(/ \.pdf$/, '%20.pdf')
    const date = /\/(20\d\d-\d\d-\d\d)-/.exec(url)?.[1]
    if (date && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date))
      items.push({ url, date })
  }
  return items
}

export const discoverySources = sources.map(({ name, kind, url, extract }) => ({
  name,
  kind,
  url,
  async scan(read) {
    const body = await read(url, limit)
    if (typeof body !== 'string' || Buffer.byteLength(body) > limit)
      throw new Error('Invalid discovery response')
    const entries = extract(body).filter((item) => isDiscoveryLink(url, item.url))
    if (!entries.length) throw new Error('No recognised links in discovery index')
    const found = new Map()
    for (const item of entries) if (incident(item.url)) found.set(item.url, item)
    return [...found.values()]
  },
}))
