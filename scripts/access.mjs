// Publisher restrictions apply to link checks as well as the scheduled collector.
// ASX disclosures are discovered through approved issuer indexes. Review these sites by hand.
const manualHosts = [
  'asx.com.au',
  'asx.api.markitdigital.com',
  'afgonline.com.au',
  'investorhub.com',
  'medibank.com.au',
  'bluescope.com',
  'woolworthsgroup.com.au',
]
export function manualOnly(url) {
  const host = new URL(url).hostname.toLowerCase().replace(/\.$/, '')
  return manualHosts.some((domain) => host === domain || host.endsWith('.' + domain))
}
