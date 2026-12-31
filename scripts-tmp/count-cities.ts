import { EXTRA_CITIES } from '../lib/geo-extra'
console.log('EXTRA:', EXTRA_CITIES.length)
console.log('SAMPLE:', JSON.stringify(EXTRA_CITIES[0]))
console.log('ALL SLUGS UNIQUE:', new Set(EXTRA_CITIES.map(c => c.slug)).size)
