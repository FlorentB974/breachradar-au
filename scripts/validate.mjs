import { readFileSync } from 'node:fs'
import { validate, validateRegister } from './schema.mjs'
const read = (k) => JSON.parse(readFileSync('src/data/' + k + '.json'))
const records = ['history', 'recent', 'catalogue'].flatMap(read)
validateRegister(records)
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
