import { readdirSync, readFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const assetsDirectory = fileURLToPath(new URL('../dist/assets/', import.meta.url))
const files = readdirSync(assetsDirectory)
  .filter((file) => file.endsWith('.js'))
  .map((file) => {
    const path = new URL(`../dist/assets/${file}`, import.meta.url)
    const contents = readFileSync(path)
    return { file, raw: statSync(path).size, gzip: gzipSync(contents, { level: 9 }).length }
  })
  .sort((first, second) => second.gzip - first.gzip)

if (files.length === 0) {
  throw new Error('No JavaScript assets found. Build the frontend before analyzing its bundle.')
}

console.log('JavaScript bundle sizes (largest gzip first)')
for (const asset of files) {
  console.log(`${asset.file.padEnd(46)} ${(asset.raw / 1024).toFixed(1).padStart(7)} KiB raw  ${(asset.gzip / 1024).toFixed(1).padStart(7)} KiB gzip`)
}
const totals = files.reduce((result, asset) => ({
  raw: result.raw + asset.raw,
  gzip: result.gzip + asset.gzip,
}), { raw: 0, gzip: 0 })
console.log(`${'TOTAL'.padEnd(46)} ${(totals.raw / 1024).toFixed(1).padStart(7)} KiB raw  ${(totals.gzip / 1024).toFixed(1).padStart(7)} KiB gzip`)
