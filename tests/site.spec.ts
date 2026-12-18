import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import type { Incident } from '../src/register'
const incidents: Incident[] = ['recent', 'history', 'catalogue'].flatMap((x) =>
  JSON.parse(readFileSync('src/data/' + x + '.json', 'utf8')),
)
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
  const email = page.getByLabel('Email address', { exact: true })
  const button = page.getByRole('button', { name: 'Check exposure' })
  await email.fill('invalid')
  await button.click()
  await expect(page.getByRole('status')).toContainText('Enter a full')
  expect(calls).toBe(0)
  await email.fill('test@example.invalid')
  await button.click()
  await expect(page.getByRole('status')).toContainText('2 public')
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
    'guide',
    'alerts',
    'sources',
    'privacy',
  ]) {
    await page.goto('./#' + route)
    await expect(page.locator('main h1')).toBeVisible()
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
