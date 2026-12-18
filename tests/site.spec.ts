import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import type { Incident } from '../src/register'
const incidents: Incident[] = ['recent', 'history', 'catalogue'].flatMap((x) =>
  JSON.parse(readFileSync('src/data/' + x + '.json', 'utf8')),
)
test('homepage shows the email check immediately and submits once on Enter without saving results', async ({
  page,
}) => {
  const address = 'homepage@example.invalid'
  const calls: string[] = []
  await page.route('https://api.xposedornot.com/**', async (route) => {
    calls.push(route.request().url())
    await route.fulfill({
      json: {
        ExposedBreaches: null,
        BreachesSummary: { site: '' },
        BreachMetrics: null,
        ExposedPastes: null,
        PasteMetrics: null,
        PastesSummary: { cnt: 0, domain: '', tmpstmp: '' },
      },
    })
  })
  await page.goto('./')
  const home = page.url()
  const main = page.getByRole('main')
  const heading = main.locator('h1')
  const email = main.getByLabel('Email address', { exact: true })
  const submit = main.getByRole('button', { name: 'Check my email', exact: true })
  const privacy = page.getByRole('contentinfo').getByRole('link', { name: 'Privacy', exact: true })
  await expect(privacy).toHaveAttribute('href', '#privacy')
  await expect(page.locator('a[href="#privacy"]')).toHaveCount(1)
  await expect(heading).toHaveText('Has your email appeared in a data breach?')
  await page.waitForFunction(() => document.fonts.status === 'loaded')
  for (const element of [heading, email, submit]) {
    await expect(element).toBeVisible()
    await expect(element).toBeInViewport({ ratio: 1 })
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(calls).toEqual([])
  const storage = async () => ({
    persistent: await page.context().storageState({ indexedDB: true }),
    session: await page.evaluate(() => Object.entries(sessionStorage)),
  })
  const before = await storage()
  await page.locator('.tools').getByRole('link', { name: 'Check my exposure' }).click()
  await expect(email).toBeFocused()
  await expect(page).toHaveURL(home)
  await email.pressSequentially(address)
  await expect(email).toHaveValue(address)
  expect(await storage()).toEqual(before)
  expect(calls).toEqual([])
  await email.press('Enter')
  const result = main.getByRole('status').filter({ hasText: 'No public matches' })
  await expect(result).toBeVisible()
  await expect(main).not.toContainText(/xposedornot/i)
  await expect(
    result.getByRole('link', { name: 'Search Australian reports by organisation' }),
  ).toHaveAttribute('href', '#incidents')
  await expect(page).toHaveURL(home)
  await expect(email).toHaveValue('')
  expect(await storage()).toEqual(before)
  const clear = main.getByRole('button', { name: 'Clear results' })
  await clear.click()
  await expect(result).toHaveCount(0)
  await expect(clear).toHaveCount(0)
  await expect(email).toBeFocused()
  await expect(email).toHaveValue('')
  await expect(submit).toBeEnabled()
  await expect(page).toHaveURL(home)
  expect(await storage()).toEqual(before)
  expect(calls).toEqual([
    'https://api.xposedornot.com/v1/breach-analytics?email=' + encodeURIComponent(address),
  ])
  await privacy.click()
  await expect(page.getByRole('heading', { name: 'Privacy & security' })).toBeVisible()
})
test('a public register search stays separate from a personal email check', async ({ page }) => {
  let calls = 0
  await page.route('https://api.xposedornot.com/**', async (route) => {
    calls++
    await route.fulfill({
      json: {
        ExposedBreaches: { breaches_details: [{ searchable: true, breach: 'Example' }] },
      },
    })
  })
  await page.goto('./')
  await page.getByLabel('Email address', { exact: true }).fill('example@example.invalid')
  await page.getByRole('button', { name: 'Check my email' }).click()
  await expect(page.getByRole('status')).toHaveText('1 public breach found')
  await page.getByRole('link', { name: 'Search Australian reports by organisation' }).click()
  await expect(page).toHaveURL(/#incidents$/)
  const search = page.getByLabel('Search organisations and brands')
  await expect(search).toHaveValue('')
  await search.fill('Everyday Rewards')
  const second = page.locator('a[href="#incident/woolworths-systems-2026"]')
  await expect(second).toContainText('Unknown')
  await expect(page.locator('a[href="#incident/woolworths-customer-database-2026"]')).toContainText(
    'Confirmed',
  )
  await second.click()
  await expect(page.getByRole('heading', { name: 'Other reports for Woolworths Group' })).toBeVisible()
  await page.getByRole('link', { name: '4 Dec 2026 · Data breach' }).click()
  await expect(page.getByText(/14 million records/)).toBeVisible()
  await expect(page.locator('.response')).toHaveCount(0)
  expect(page.url()).not.toContain('example')
  expect(calls).toBe(1)
})
test('organisation filters reject pasted and encoded email addresses without a provider request', async ({
  page,
}) => {
  const calls: string[] = []
  await page.route('https://api.xposedornot.com/**', async (route) => {
    calls.push(route.request().url())
    await route.abort()
  })
  await page.goto('./#incidents?state=VIC&q=private%40example.invalid')
  await expect(page).toHaveURL(/#incidents\?state=VIC$/)
  const input = page.getByLabel('Search organisations')
  const before = await page.context().storageState()
  await input.fill('private@example.invalid')
  await expect(input).toHaveValue('')
  await expect(page.getByRole('alert')).toContainText('email checker')
  await expect(page).toHaveURL(/#incidents\?state=VIC$/)
  expect(await page.context().storageState()).toEqual(before)
  expect(calls).toEqual([])
})
test('data quality links to reviewed listings and related supplier reports', async ({ page }) => {
  const queue = JSON.parse(readFileSync('src/data/quality.json', 'utf8')).queue as Record<string, number>
  const coverage = JSON.parse(readFileSync('src/data/coverage.json', 'utf8'))
  const groups = JSON.parse(readFileSync('src/data/events.json', 'utf8')) as {
    supplier: string
    reports: string[]
  }[]
  const linkedCount = (supplier: string) => groups.find((g) => g.supplier === supplier)!.reports.length
  await page.goto('./#quality')
  await expect(page.getByText(/items? awaiting review/)).toContainText(
    String(Object.values(queue).reduce((a, b) => a + b, 0)),
  )
  await expect(page.getByRole('heading', { name: 'Source freshness' })).toBeVisible()
  await page.getByRole('link', { name: /Searchable listing/ }).click()
  const listed = coverage.unavailable ? 0 : coverage.listed.length
  await expect(page.getByRole('status')).toContainText(listed + ' matching')
  if (listed) {
    await page.locator('a.table-row').first().click()
    await expect(page.getByText(/This incident is searchable by email/)).toBeVisible()
    await expect(page.getByRole('main')).not.toContainText(/xposedornot/i)
  }
  await page.goto('./#quality')
  await page.getByRole('link', { name: /Yotpo/ }).click()
  await expect(page.getByRole('status')).toContainText(
    linkedCount('Yotpo') + ' matching reports · 1 after grouping',
  )
  await page.getByRole('button', { name: 'Reset filters' }).click()
  await page.getByLabel('Search organisations').fill('Loanapp')
  await expect(page.getByRole('status')).toContainText(linkedCount('Simpology') + ' matching reports')
  await page.locator('a[href="#incident/amp-bank-simpology-2026"]').click()
  await page.getByRole('link', { name: /reports linked to Simpology/ }).click()
  await expect(page.getByLabel('Shared event')).toHaveValue('simpology-2026')
  await page.goto('./#statistics')
  await page.getByRole('button', { name: 'Australians', exact: true }).click()
  await expect(page.getByText(/specifically for Australians/)).toContainText(
    incidents.filter((i) => i.australians !== null).length + ' of ' + incidents.length,
  )
})
test('overview, interactive chart and geographic filters', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Incident overview' })).toBeVisible()
  await expect(page.locator('.metric strong').first()).toHaveText(incidents.length.toLocaleString('en-AU'))
  await page.getByRole('button', { name: '6M' }).click()
  await expect(page.getByRole('button', { name: '6M' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'All incidents' }).click()
  await expect(page.getByRole('button', { name: 'All incidents' })).toHaveAttribute('aria-pressed', 'false')
  const boxes = await page
    .locator('.pin')
    .evaluateAll((links) => links.map((x) => x.getBoundingClientRect().toJSON()))
  for (const a of boxes)
    for (const b of boxes)
      if (a !== b)
        expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBeTruthy()
  await page.locator('.pin').filter({ hasText: 'VIC' }).click()
  await expect(page.getByLabel('State or territory')).toHaveValue('VIC')
  await expect(page.locator('a.table-row').first()).toBeVisible()
  expect(errors).toEqual([])
})
test('search, advanced filters, pagination, sorting and permanent detail links', async ({ page }) => {
  await page.goto('./#incidents')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page).toHaveURL(/page=2/)
  await page.getByLabel('Sort incidents').selectOption('oldest')
  await expect(page.locator('a.table-row').first()).toHaveAttribute(
    'href',
    '#incident/' + incidents.toSorted((a, b) => a.disclosed.localeCompare(b.disclosed))[0].id,
  )
  await page.getByLabel('Search organisations').fill('qantas')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await page.getByLabel('Reported from').fill('2025-01-01')
  await page.getByRole('combobox', { name: 'Personal data exposure' }).selectOption('Confirmed')
  const link = page.locator('a[href="#incident/qantas-2025"]')
  await expect(link).toBeVisible()
  await link.click()
  await expect(page.locator('h1')).toHaveText('Qantas')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Timeline' })).toBeVisible()
  await expect(page.locator('.source a').first()).toHaveAttribute('href', /^https:/)
  await page.goBack()
  await expect(page.getByLabel('Search organisations')).toHaveValue('qantas')
  await page.getByLabel('Search organisations').fill('no-such-org-123')
  await expect(page.getByText(/No reports match/)).toBeVisible()
})
test('only user-triggered checks send one request and public results clear on navigation', async ({
  page,
}) => {
  let calls = 0
  await page.route('https://api.xposedornot.com/**', async (route) => {
    calls++
    await route.fulfill({
      json: {
        ExposedBreaches: {
          breaches_details: [
            {
              searchable: 'Yes',
              domain: 'sample.com.au',
              breach: 'SampleAU',
              xposed_date: '2024',
              xposed_data: 'Passwords;Names',
              password_risk: 'easytocrack',
            },
            { searchable: 'No', breach: 'HiddenEntry' },
            { searchable: 'Yes', breach: 'International', xposed_date: '2021' },
          ],
        },
      },
    })
  })
  await page.goto('./#check')
  await expect(page.locator('a[href="#privacy"]')).toHaveCount(1)
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' })).toBeVisible()
  const email = page.getByLabel('Email address', { exact: true })
  const button = page.getByRole('button', { name: 'Check exposure' })
  await email.fill('invalid')
  await button.click()
  await expect(page.getByRole('status')).toContainText('Enter a full')
  expect(calls).toBe(0)
  await email.fill('test@example.invalid')
  await button.click()
  await expect(page.getByRole('status')).toContainText('2 public')
  await expect(page.locator('.response').getByText(/XposedOrNot/)).toBeVisible()
  expect((await page.locator('body').innerText()).match(/xposedornot/gi)).toHaveLength(1)
  await expect(page.getByText(/2024 · Australian domain/)).toBeVisible()
  await expect(page.getByText('International', { exact: true })).toBeVisible()
  await expect(page.getByText('HiddenEntry')).toHaveCount(0)
  await expect(email).toHaveValue('')
  expect(calls).toBe(1)
  expect(page.url()).not.toContain('example')
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toMatch(
    /SampleAU|test@/,
  )
  await page.getByText(/Recovery steps by data type/).click()
  await expect(page.getByRole('heading', { name: 'Identity protection guide' })).toBeVisible()
  await page.goBack()
  await expect(page.locator('.response')).toHaveCount(0)
})
test('rate limits provide an official fallback', async ({ page }) => {
  await page.route('https://api.xposedornot.com/**', (r) =>
    r.fulfill({ status: 429, json: { retry_after: 60 } }),
  )
  await page.goto('./#check')
  await page.getByLabel('Email address', { exact: true }).fill('synthetic@example.invalid')
  await page.getByRole('button', { name: 'Check exposure' }).click()
  await expect(page.getByRole('status')).toContainText('Request limit')
  await expect(page.getByRole('main')).not.toContainText(/xposedornot/i)
  await expect(page.locator('.response a')).toHaveAttribute('href', 'https://xposedornot.com/')
})
test('keyboard navigation, theme, chart tables and public warnings', async ({ page, isMobile }) => {
  await page.goto('./')
  await page.keyboard.press('Tab')
  await expect(page.getByText('Skip to content')).toBeFocused()
  await page.getByLabel('Use light mode').click()
  if (isMobile) await page.getByLabel('Open menu').click()
  await page.getByRole('link', { name: 'Statistics', exact: true }).first().click()
  await page.getByText('View annual counts').click()
  await expect(page.locator('.activity tbody tr').first()).toBeVisible()
  await page.getByText('All periods and official sources').click()
  await expect(page.locator('.oaic tbody tr').first()).toBeVisible()
  await page.goto('./#alerts')
  await page.getByRole('button', { name: 'Advisory' }).click()
  await expect(page.locator('.warning').first()).toHaveAttribute(
    'href',
    /^https:\/\/www.cyber.gov.au\/advisory/,
  )
})
test('routes fit viewport and pass automated WCAG checks', async ({ page, isMobile }) => {
  test.setTimeout(100000)
  const failures: string[] = []
  for (const route of [
    'overview',
    'incidents',
    'incident/qantas-2025',
    'check',
    'statistics',
    'quality',
    'guide',
    'alerts',
    'sources',
    'privacy',
  ]) {
    await page.goto('./#' + route)
    await expect(page.locator('main h1')).toBeVisible()
    if (route === 'privacy') await expect(page.getByRole('main')).toContainText('XposedOrNot')
    else await expect(page.locator('body')).not.toContainText(/xposedornot/i)
    await page.waitForFunction(() => document.fonts.status === 'loaded')
    if (isMobile && route === 'overview') await page.getByLabel('Use light mode').click()
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true)
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    for (const v of audit.violations)
      failures.push(route + ' ' + v.id + ' ' + v.nodes[0].target.join(' ') + ' ' + v.nodes[0].failureSummary)
  }
  expect(failures).toEqual([])
})
