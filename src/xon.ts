/** Public, user-initiated XposedOrNot checks. See docs/xposedornot.md. */
export interface Breach {
  name: string
  domain: string | null
  date: string | null
  dataTypes: string[]
  passwords: boolean
  passwordRisk: string | null
  australian: boolean
  unverified?: boolean
  url: string | null
}

export type ExposureResult =
  | { status: 'found'; breaches: Breach[]; risk: string | null }
  | { status: 'rate-limited'; retryAfter: number | null }
  | { status: 'none' | 'invalid' | 'restricted' | 'unexpected' | 'unavailable' | 'timeout' | 'aborted' }

const domainPattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i

export function validateEmail(email: string): boolean {
  const address = email.trim()
  const [local, domain, extra] = address.split('@')
  if (!local || !domain || extra !== undefined || address.length > 254 || local.length > 64) return false
  // Use the provider's supported syntax so unsupported addresses stay local.
  return domainPattern.test(domain) && local.split('.').every((part) => /^[a-z0-9_%+-]+$/i.test(part))
}

// Timestamps only. The provider enforces the shared per-IP limits across tabs and devices.
const limits = [
  [2, 1000],
  [25, 3_600_000],
  [100, 86_400_000],
] as const
const requests: number[] = []
let blockedUntil = 0

function reserveRequest(): number {
  const now = Date.now()
  let earliest = blockedUntil
  for (const [count, windowMs] of limits) {
    const previous = requests.at(-count)
    if (previous !== undefined) earliest = Math.max(earliest, previous + windowMs)
  }
  if (earliest > now) return Math.ceil((earliest - now) / 1000)
  requests.push(now)
  if (requests.length > 100) requests.shift()
  return 0
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function rateLimited(response: Response): Promise<ExposureResult> {
  const header = response.headers.get('Retry-After')
  let delay: unknown = header && /^\d+$/.test(header) ? Number(header) : null
  if (delay === null) {
    const body: unknown = await response.json().catch(() => null)
    if (isRecord(body)) delay = isRecord(body.detail) ? body.detail.retry_after : body.retry_after
  }
  const retryAfter = typeof delay === 'number' && Number.isSafeInteger(delay) && delay > 0 ? delay : null
  blockedUntil = Math.max(blockedUntil, Date.now() + (retryAfter ?? 60) * 1000)
  return { status: 'rate-limited', retryAfter }
}

function breachDate(value: unknown): string | null {
  if (typeof value !== 'string') return null
  if (/^(19|20)\d{2}$/.test(value)) return value
  if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value) ? value : null
}

function label(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= 160 &&
    !/[@<>\p{Cc}\p{Cf}]/u.test(value)
  )
}

function isRestricted(row: Record<string, unknown>): boolean {
  const searchable = row.searchable === true || row.searchable === 'Yes'
  return (
    !searchable ||
    [row.sensitive, row.restricted, row.is_sensitive].some(
      (flag) => flag != null && !/^(no|false|0)$/i.test(String(flag)),
    )
  )
}

const passwordLabels = new Map([
  ['plaintext', 'Plain text'],
  ['easytocrack', 'Weak hash'],
  ['hardtocrack', 'Strong hash'],
])

function publicBreach(row: Record<string, unknown>, name: string): Breach {
  const domain =
    typeof row.domain === 'string' && row.domain.length <= 253 && domainPattern.test(row.domain)
      ? row.domain.toLowerCase()
      : null
  const types = typeof row.xposed_data === 'string' ? row.xposed_data.split(';') : []
  const dataTypes = [...new Set(types.map((type) => type.trim()).filter(label))]
  const passwordRisk =
    typeof row.password_risk === 'string'
      ? (passwordLabels.get(row.password_risk.toLowerCase()) ?? null)
      : null

  return {
    name,
    domain,
    date: breachDate(row.xposed_date),
    dataTypes,
    passwords: passwordRisk !== null || dataTypes.some((type) => /\bpasswords?\b/i.test(type)),
    passwordRisk,
    australian: domain?.endsWith('.au') ?? false,
    ...(row.verified != null && row.verified !== true && row.verified !== 'Yes' ? { unverified: true } : {}),
    // Never follow arbitrary API-supplied references or fetch third-party logos.
    url: /^[a-z0-9][a-z0-9._-]*$/i.test(name) ? `https://xposedornot.com/breach/${name}` : null,
  }
}

function riskLabel(metrics: unknown): string | null {
  if (!isRecord(metrics) || !Array.isArray(metrics.risk)) return null
  const [risk] = metrics.risk
  const value = isRecord(risk) ? risk.risk_label : null
  return typeof value === 'string' && /^(low|moderate|medium|high|critical)$/i.test(value) ? value : null
}

function interpret(body: unknown): ExposureResult {
  if (!isRecord(body) || body.error || body.Error || body.detail) return { status: 'unexpected' }
  const { ExposedBreaches: exposed, BreachesSummary: summary, BreachMetrics: metrics } = body
  if (body.ShieldOn || (isRecord(summary) && summary.sensitive_site)) return { status: 'restricted' }
  // Only the documented empty payload counts as a negative. An HTTP 404 is ambiguous.
  if (
    exposed === null &&
    isRecord(summary) &&
    summary.site === '' &&
    metrics === null &&
    body.ExposedPastes === null &&
    body.PasteMetrics === null &&
    isRecord(body.PastesSummary) &&
    body.PastesSummary.cnt === 0
  )
    return { status: 'none' }

  if (!isRecord(exposed)) return { status: 'unexpected' }
  if (exposed.sensitive_breaches_details) return { status: 'restricted' }
  const rows: unknown = exposed.breaches_details
  if (!Array.isArray(rows) || !rows.length) return { status: 'unexpected' }
  const breaches: Breach[] = []
  for (const row of rows) {
    if (!isRecord(row)) return { status: 'unexpected' }
    if (isRestricted(row)) continue
    if (!label(row.breach)) return { status: 'unexpected' }
    breaches.push(publicBreach(row, row.breach.trim()))
  }
  if (!breaches.length) return { status: 'restricted' }
  return { status: 'found', breaches, risk: breaches.length === rows.length ? riskLabel(metrics) : null }
}

export async function checkExposure(email: string, signal?: AbortSignal): Promise<ExposureResult> {
  if (signal?.aborted) return { status: 'aborted' }
  if (!validateEmail(email)) return { status: 'invalid' }
  const retryAfter = reserveRequest()
  if (retryAfter) return { status: 'rate-limited', retryAfter }

  const controller = new AbortController()
  const cancel = () => controller.abort()
  const timeout = setTimeout(cancel, 12_000)
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    const query = new URLSearchParams({ email: email.trim() })
    const response = await fetch(`https://api.xposedornot.com/v1/breach-analytics?${query}`, {
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
    })
    if (response.status === 429) return await rateLimited(response)
    if ([400, 422].includes(response.status)) return { status: 'invalid' }
    if ([401, 403, 451].includes(response.status)) return { status: 'restricted' }
    if (response.status !== 200) return { status: 'unavailable' }
    return interpret(await response.json())
  } catch (error) {
    if (signal?.aborted) return { status: 'aborted' }
    if (controller.signal.aborted) return { status: 'timeout' }
    return { status: error instanceof SyntaxError ? 'unexpected' : 'unavailable' }
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', cancel)
  }
}
