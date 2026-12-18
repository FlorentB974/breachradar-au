import { readFileSync } from 'node:fs'
import { validate, validateRegister, validateEvents } from './schema.mjs'
import { validateCoverage } from './coverage.mjs'
import { validateMonitor } from './monitor.mjs'
const read = (k) => JSON.parse(readFileSync('src/data/' + k + '.json'))
const records = ['history', 'recent', 'catalogue'].flatMap(read)
validateRegister(records)
validateCoverage(read('coverage'), records)
validateEvents(read('events'), records)
validateMonitor(JSON.parse(readFileSync('scripts/monitor.json')), read('quality'), records)
for (const k of ['oaic', 'alerts', 'collection']) validate(k, read(k))
validate('fingerprints', JSON.parse(readFileSync('scripts/fingerprints.json')))
console.log(
  records.length +
    ' incidents, ' +
    records.filter((x) => x.verification === 'Confirmed').length +
    ' confirmed, ' +
    records.filter((x) => x.exposure === 'Confirmed').length +
    ' with confirmed exposure, ' +
    read('alerts').length +
    ' warnings, ' +
    read('oaic').length +
    ' OAIC periods',
)
