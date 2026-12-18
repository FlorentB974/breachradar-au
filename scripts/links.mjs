// Run only against maintainer-reviewed data, never against untrusted PR contents in CI.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import robotsParser from 'robots-parser'
import { manualOnly } from './access.mjs'
const agent = 'BreachRadarAU/1.0'
const file = '.cache/links.json'
mkdirSync('.cache', { recursive: true })
const results = process.argv.includes('--resume') && existsSync(file) ? JSON.parse(readFileSync(file)) : {}
const links = new Set()
function visit(item) {
  if (typeof item === 'string' && item.startsWith('https://')) links.add(item)
  else if (item && typeof item === 'object') Object.values(item).forEach(visit)
}
for (const path of readdirSync('src/data').filter((x) => x.endsWith('.json')))
  visit(JSON.parse(readFileSync('src/data/' + path)))
for (const path of readdirSync('src').filter((x) => x.match(/\.(ts|tsx)$/))) {
  for (const [url] of readFileSync('src/' + path, 'utf8').matchAll(
    /https:\/\/[a-zA-Z0-9.%-]+[^\s"'<>{}`]*[a-zA-Z0-9/]/g,
  ))
    links.add(url)
}
async function fetchUrl(url, method = 'GET') {
  const res = await fetch(url, {
    method,
    headers: { 'User-Agent': agent },
    redirect: 'manual',
    signal: AbortSignal.timeout(9000),
  })
  return res
}
for (const url of links) if (manualOnly(url)) results[url] = 'manual review'
const queue = Object.entries(
  Object.groupBy(
    [...links].filter((x) => !results[x]),
    (u) => new URL(u).origin,
  ),
).sort((a, b) => b[1].length - a[1].length)
async function worker() {
  while (queue.length) {
    const [origin, urls] = queue.shift()
    const robotUrl = origin + '/robots.txt'
    let robots
    try {
      const response = await fetchUrl(robotUrl)
      if (response.ok) robots = robotsParser(robotUrl, await response.text())
      else if (response.status !== 404 && response.status !== 410) throw new Error()
    } catch {
      urls.forEach((x) => (results[x] = 'robots unavailable'))
      continue
    }
    for (const url of urls) {
      if (robots?.isAllowed(url, agent) === false) {
        results[url] = 'excluded'
        continue
      }
      await wait(Math.max(500, (robots?.getCrawlDelay(agent) || 0) * 1000))
      try {
        let res = await fetchUrl(url, 'HEAD')
        if ([404, 405, 501].includes(res.status)) {
          res = await fetchUrl(url)
          await res.body?.cancel()
        }
        results[url] = res.status
        if (res.status === 429) {
          break
        }
      } catch {
        results[url] = 'unreachable'
      }
    }
    writeFileSync(file, JSON.stringify(results, null, 2))
  }
}
await Promise.all(Array.from({ length: 10 }, worker))
writeFileSync(file, JSON.stringify(results, null, 2))
const counts = {}
for (const u of links) {
  let k = results[u] ?? 'deferred'
  counts[k] = (counts[k] || 0) + 1
}
console.log(links.size, 'unique URLs', counts, 'Details in ' + file)
if ([...links].some((u) => [404, 410].includes(results[u]))) process.exitCode = 1
