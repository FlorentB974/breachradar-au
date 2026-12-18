import Ajv from 'ajv'
import formats from 'ajv-formats'
const ajv = new Ajv({ allErrors: true })
formats(ajv)
const string = { type: 'string', minLength: 1, maxLength: 2000, pattern: '^[^<>\\u0000-\\u001F]+$' }
const url = {
  type: 'string',
  format: 'uri',
  pattern: '^https://[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}(?:/[^\\s<>]*)?$',
}
const date = { type: 'string', format: 'date' }
const timestamp = { type: 'string', format: 'date-time' }
const count = { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER }
const anyOf = (...values) => ({ enum: values })
const optional = (s) => ({ anyOf: [s, { type: 'null' }] })
const array = (items, minItems = 0) => ({ type: 'array', items, minItems, uniqueItems: true })
const object = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const state = anyOf('NSW', 'VIC', 'WA', 'NT', 'QLD', 'TAS', 'SA', 'ACT')
const hash = { type: 'string', pattern: '^[a-f0-9]{64}$' }
const source = object({
  title: string,
  publisher: string,
  url,
  date: optional(date),
  kind: anyOf('Government', 'Regulator', 'Company', 'Research', 'Media', 'Disclosure'),
})
const record = {
  id: { type: 'string', pattern: '^[a-z0-9-]+$' },
  organisation: string,
  website: optional(url),
  industry: string,
  country: optional(string),
  state: optional(state),
  type: anyOf(
    'Data breach',
    'Supply chain',
    'Ransomware',
    'Unauthorised access',
    'Credential exposure',
    'Espionage',
    'DDoS',
    'Other',
    'Human error',
    'Phishing',
    'Insider',
    'System fault',
    'Credential stuffing',
    'Lost device',
  ),
  incidentDate: optional({ anyOf: [date, { type: 'string', pattern: '^[0-9]{4}(?:-(?:0[1-9]|1[0-2]))?$' }] }),
  discovered: optional(date),
  disclosed: date,
  status: anyOf('Resolved', 'Contained', 'Investigating', 'Unknown'),
  verification: anyOf('Confirmed', 'Suspected', 'Unverified'),
  exposure: anyOf('Confirmed', 'Possible', 'Unknown', 'No evidence'),
  affected: optional(count),
  australians: optional(count),
  data: array(string),
  summary: string,
  actions: array(string, 1),
  statement: optional(url),
  sources: array(source, 1),
  verifiedAt: timestamp,
  updatedAt: timestamp,
}
export const incidentSchema = object(
  {
    ...record,
    aliases: array(string, 1),
    states: array(state),
    credit: object({ grade: anyOf('A', 'B'), reviewed: date }),
  },
  Object.keys(record),
)
const status = object({
  name: string,
  url,
  checked: timestamp,
  success: optional(timestamp),
  error: optional(string),
})
export const schemas = {
  incident: incidentSchema,
  oaic: array(object({ period: string, start: date, end: date, notifications: count, url }), 1),
  alerts: array(object({ title: string, date, url, kind: anyOf('Alert', 'Advisory') }), 1),
  collection: array(status, 1),
  fingerprints: {
    type: 'object',
    patternProperties: { '^(?:[0-9]{4}/[a-z0-9-]+|oaic)$': hash },
    additionalProperties: false,
  },
}
const validators = Object.fromEntries(
  Object.entries(schemas).map(([name, schema]) => [name, ajv.compile(schema)]),
)
export function validate(name, data) {
  const validator = validators[name]
  if (!validator(data)) throw Error(name + ' ' + (data?.id ?? '') + ' ' + ajv.errorsText(validator.errors))
  if (name === 'incident') {
    if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(JSON.stringify(data)))
      throw Error('Possible personal address in ' + data.id)
    if (data.australians && data.affected && data.australians > data.affected)
      throw Error('Population mismatch ' + data.id)
    if (data.exposure === 'Confirmed' && data.verification !== 'Confirmed')
      throw Error('Inconsistent verification ' + data.id)
    if (
      data.incidentDate &&
      (data.incidentDate > data.disclosed || (data.discovered && data.incidentDate > data.discovered))
    )
      throw Error('Inconsistent incident chronology ' + data.id)
    if (data.disclosed > new Date().toLocaleDateString('sv-SE', { timeZone: 'Australia/Sydney' }))
      throw Error('Future disclosure ' + data.id)
  }
}
export function validateRegister(register) {
  const ids = new Set(),
    pairs = new Set()
  for (const r of register) {
    validate('incident', r)
    const pair = r.organisation.toLowerCase() + '/' + r.disclosed
    if (ids.has(r.id) || pairs.has(pair)) throw Error('Duplicate ' + r.id)
    ids.add(r.id)
    pairs.add(pair)
  }
  if (!ids.size) throw Error('Empty register')
}
