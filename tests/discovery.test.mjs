import { describe, expect, it, vi } from 'vitest'
import { discoverySources, isDiscoveryLink } from '../scripts/discovery.mjs'

const source = (host) => discoverySources.find((s) => new URL(s.url).hostname === host)
const itnews = source('www.itnews.com.au')
const smart = source('www.smartcompany.com.au')
const qantas = source('news.qantas.com')
const alliance = source('www.allianceairlines.com.au')
const article = 'https://www.itnews.com.au/news/retailer-reports-data-breach-123456'
const release = 'https://news.qantas.com/media-releases/2026/update-on-cyber-incident'
const doc = '/docs/default-source/default-document-library/2026-12-16---cyber-security-incident'
const sitemap = (...urls) =>
  '<urlset>' +
  urls.map((url) => '<url><loc>' + url + '</loc><lastmod>2026-12-18</lastmod></url>').join('') +
  '</urlset>'
const rss = (items) => '<rss><channel>' + items + '</channel></rss>'

describe('public disclosure discovery', () => {
  it('keeps only the clean iTnews permalink and day, without following any item or retaining copy', async () => {
    const item =
      '<item><title>Text</title><guid>' +
      article +
      '</guid><link>' +
      article +
      '?utm_source=feed</link>' +
      '<pubDate>Fri, 18 Dec 2026 03:10:00 +1000</pubDate><description><![CDATA[private@example.invalid]]></description></item>'
    const read = vi
      .fn()
      .mockResolvedValue(
        rss(item + item + '<item><guid>' + article.replace('data-breach', 'earnings') + '</guid></item>'),
      )
    expect(await itnews.scan(read)).toEqual([{ url: article, date: '2026-12-18' }])
    expect(read.mock.calls).toEqual([[itnews.url, 512 * 1024]])
  })

  it('reads SmartCompany article links, converts UTC to Australian dates, and preserves missing dates', async () => {
    const base = 'https://www.smartcompany.com.au/retail/'
    const link = base + 'shopper-information-breached/'
    const second = base + 'second-cyber-attack/'
    const xml = rss(
      '<item><link>' +
        link +
        '</link><guid>https://www.smartcompany.com.au/?p=3</guid><pubDate>Thu, 17 Dec 2026 15:00:00 +0000</pubDate></item>' +
        '<item><link>' +
        second +
        '</link><pubDate>Tue, 31 Feb 2026 09:00:00 +0000</pubDate></item>' +
        '<item><link>' +
        link +
        '?ref=tracking</link></item>',
    )
    expect(await smart.scan(async () => xml)).toEqual([
      { url: link, date: '2026-12-18' },
      { url: second, date: null },
    ])
  })

  it.each([
    ['news.qantas.com', release],
    ['www.ipc.nsw.gov.au', 'https://www.ipc.nsw.gov.au/news-events/statements/possible-privacy-breach'],
    [
      'www.ag.gov.au',
      'https://www.ag.gov.au/about-us/publications/registry-cyber-security-incident-statement',
    ],
  ])('limits %s to disclosure links and never treats lastmod as publication', async (host, url) => {
    const index = source(host)
    const base = url.slice(0, url.lastIndexOf('/') + 1)
    const body = sitemap(
      url,
      url,
      base + 'data-breach-response-plan',
      base + 'procedures-breaches-code-conduct',
      base + 'cyber-security-training',
      base + 'incidentally',
      base + 'report?incident=data-breach',
    )
    expect(await index.scan(async () => body)).toEqual([{ url, date: null }])
    expect(await index.scan(async () => sitemap(base + 'ordinary-update'))).toEqual([])
  })

  it('reads dated Alliance issuer PDFs, including the space in its published filename', async () => {
    const url = 'https://www.allianceairlines.com.au' + doc + '%20.pdf'
    const link = (path) => '<a href="' + path + '">Release</a>'
    const body =
      link(doc + ' .pdf') +
      link(url) +
      link(doc.replace('12-16', '02-31') + '.pdf') +
      link(doc.replace('cyber-security-incident', 'results') + '.pdf') +
      '<script>' +
      link(doc + '-script.pdf') +
      '</script><!--' +
      link(doc + '-comment.pdf') +
      '-->'
    expect(await alliance.scan(async () => body)).toEqual([{ url, date: '2026-12-16' }])
  })

  it('validates raw source and candidate together, before normalisation', () => {
    for (const [index, target] of [
      [itnews, article],
      [qantas, release],
      [alliance, 'https://www.allianceairlines.com.au' + doc + '%20.pdf'],
    ]) {
      const host = new URL(target).hostname
      expect(isDiscoveryLink(index.url, target)).toBe(true)
      expect(isDiscoveryLink(index.url + '?debug=true', target)).toBe(false)
      expect(isDiscoveryLink(smart.url, target)).toBe(false)
      for (const unsafe of [
        target + '#x',
        target + '?next=other',
        target + '\n',
        target.replace(host, host + ':443'),
        target.replace('https:', 'http:'),
        target.replace(host, 'user@' + host),
        target.replace(host, host + '.example.invalid'),
        target.replace(host, host + '/a/..'),
        target.replace(host, host + '/%2e%2e'),
        target.replace(host, host + '%2f'),
        target.replace(host, host + '/admin'),
        null,
        [target],
      ])
        expect(isDiscoveryLink(index.url, unsafe)).toBe(false)
    }
  })

  it('rejects malformed, oversized and unrelated responses without treating source failures as empty results', async () => {
    for (const xml of [
      '<!DOCTYPE root>' + sitemap(release),
      '<!ENTITY external>' + sitemap(release),
      '<urlset>',
      '<html>denied</html>',
      sitemap('https://example.invalid/data-breach'),
      'x'.repeat(524289),
    ]) {
      await expect(qantas.scan(async () => xml)).rejects.toThrow()
    }
    await expect(
      itnews.scan(async () => rss(('<item><guid>' + article + '</guid></item>').repeat(251))),
    ).rejects.toThrow()
    await expect(alliance.scan(async () => '<html>access denied</html>')).rejects.toThrow()
    await expect(
      smart.scan(async () => {
        throw new Error('Excluded by robots.txt')
      }),
    ).rejects.toThrow('Excluded')
  })
})
