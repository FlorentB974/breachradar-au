// Trust is bound to a reviewed issuer and host. Incoming catalogues cannot nominate a new host.
const issuers = new Map(
  Object.entries({
    'www.bunnings.com.au': 'Bunnings',
    'www.davidjones.com': 'David Jones',
    'www.cabrini.com.au': 'Cabrini Health',
    'www.awh.org.au': 'Albury Wodonga Health',
    'www.crownresorts.com.au': 'Crown Resorts',
    'www.regis.com.au': 'Regis Healthcare',
    'www.maytronics.com.au': 'Maytronics Australia',
    'www.forhealth.com.au': 'ForHealth Group',
    'www.svha.org.au': "St Vincent's Hospital Melbourne",
    'auspost.com.au': 'Australia Post',
    'www.ccia.org.au': "Children's Cancer Institute",
    'www.msplus.org.au': 'MS Plus',
    'www.lchs.com.au': 'Latrobe Community Health Service',
    'www.4wdsupacentre.com.au': '4WD Supacentre',
    'www.mrvitamins.com.au': 'Mr Vitamins',
    'www.bendigohealth.org.au': 'Bendigo Health',
    'www.nab.com.au': 'National Australia Bank',
    'www.telstra.com.au': 'Telstra',
    'www.optus.com.au': 'Optus',
    'www.medibank.com.au': 'Medibank',
    'www.sydney.edu.au': 'University of Sydney',
    'www.westernsydney.edu.au': 'Western Sydney University',
    'www.anu.edu.au': 'Australian National University',
    'www.alsglobal.com': 'ALS Global',
    'www.originenergy.com.au': 'Origin Energy',
    'www.amp.com.au': 'AMP Bank',
    'news.qantas.com': 'Qantas',
    'www.regionalaustraliabank.com.au': 'Regional Australia Bank',
    'www.monashivfgroup.com.au': 'Monash IVF',
    'monashivf.com': 'Monash IVF',
    'www.virginaustralia.com': 'Virgin Australia',
    'www.cpsu.org.au': 'Community and Public Sector Union',
    'petsure.com.au': 'PetSure',
    'chungwahcc.org.au': 'Chung Wah Community Care',
    'www.questapartments.com.au': 'Quest Apartment Hotels',
    'www.firstmac.com.au': 'Firstmac',
    'www.commbank.com.au': 'Commonwealth Bank',
    'www.footballaustralia.com.au': 'Football Australia',
  }),
)
const publicHosts = new Set([
  'www.nsw.gov.au',
  'www.vic.gov.au',
  'statements.qld.gov.au',
  'www.premier.tas.gov.au',
  'www.qrida.qld.gov.au',
  'www.wa.gov.au',
  'www.act.gov.au',
  'www.sa.gov.au',
  'nt.gov.au',
  'www.health.nsw.gov.au',
  'www.ovic.vic.gov.au',
  'ovic.vic.gov.au',
  'www.service.nsw.gov.au',
  'www.ipc.nsw.gov.au',
  'www.acma.gov.au',
  'www.ag.gov.au',
])
const norm = (v) => v.toLowerCase().replace(/[^a-z0-9]/g, '')
export function sourceKind(url, organisation) {
  if (typeof url !== 'string') return null
  const host = /^https:\/\/([a-z0-9.-]+)\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*(?:\.(?:html?|aspx?))?\/?$/i
    .exec(url)?.[1]
    .toLowerCase()
  if (!host) return null
  if (/^(www\.)?(oaic|asic|apra|accc|cyber)\.gov\.au$/.test(host)) return 'Regulator'
  if (publicHosts.has(host)) return 'Government'
  if (issuers.has(host) && typeof organisation === 'string' && norm(issuers.get(host)) === norm(organisation))
    return 'Company'
  return null
}
export function disclosureText(html) {
  const withoutScripts = html
    .replace(/<(head|script|style|nav|footer|header|aside|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
  const body = withoutScripts.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? withoutScripts
  return body
    .replace(/<[^<>]*>/g, ' ')
    .replace(/&(?:apos|#39|#8217|#x2019);/gi, "'")
    .replace(/&(?:nbsp|amp|quot);/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
function dayPattern(iso) {
  if (
    !/^20\d\d-\d\d-\d\d$/.test(iso) ||
    !Number.isFinite(Date.parse(iso)) ||
    new Date(iso).toISOString().slice(0, 10) !== iso
  )
    return null
  const [y, m, d] = iso.split('-')
  const month = new Date(iso).toLocaleDateString('en-AU', { month: 'long', timeZone: 'UTC' })
  const day = '0?' + Number(d)
  const longDate = day + '(?:st|nd|rd|th)? (?:' + month + '|' + month.slice(0, 3) + '),? ' + y
  return new RegExp('\\b(?:' + iso + '|' + longDate + '|' + day + '/0?' + Number(m) + '/' + y + ')\\b', 'i')
}
export function supportsNotice(html, x) {
  const text = disclosureText(html)
  const name = norm(x.organisation)
  const date = dayPattern(x.disclosed)
  if (name.length < 3 || name.length > 200 || !date) return false
  // An occurrence date must not override an explicit, different publication date.
  const publication = /\b(?:published|publication date|date published|issued)(?: on)?[:\s]+(?=\d)/i.exec(text)
  if (publication && text.slice(publication.index + publication[0].length).search(date) !== 0) return false
  const organisation = new RegExp('\\b' + [...name].join('[^a-z0-9]*') + '\\b', 'i')
  if (
    /\b(?:alleged|unverified|unconfirmed|false alarm|hoax|simulation|exercise|hypothetical|denies|denied|denial|ruled out|whether|unable to confirm|cannot confirm)\b/i.test(
      text,
    )
  )
    return false
  // Require the affected organisation and a reported event together, not just an entity in a sidebar.
  const trigger =
    /\b(?:cyber[ -]?(?:security[ -]?)?(?:attack|incident)|data (?:security )?breach|unauthori[sz]ed access|ransomware (?:incident|attack)|security incident)\b/gi
  // A separate statement about no evidence of misuse is not a denial of the incident.
  const negation = /\b(?:no|not|never|without|[a-z]+n['’]t)\b/i
  if (text.split(/[.!?;]/).some((sentence) => negation.test(sentence) && sentence.search(trigger) !== -1))
    return false
  for (const occurrence of text.matchAll(trigger)) {
    const near = text.slice(Math.max(0, occurrence.index - 350), occurrence.index + 350)
    if (!organisation.test(near) || !date.test(near)) continue
    if (
      !/\b(?:identified|confirmed|detected|experienced|responding to|notified|investigating|became aware of|occurred|discovered|reported|contained|affected by)\b/i.test(
        near,
      )
    )
      continue
    if (
      x.incidentType === 'third_party' &&
      !/\b(?:third[ -]party|supplier|service provider|vendor)\b/i.test(near)
    )
      continue
    return true
  }
  return false
}
