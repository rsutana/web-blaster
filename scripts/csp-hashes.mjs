// Writes the sha256 hashes of every inline executable <script> in the generated HTML into the
// Content-Security-Policy in .output/public/.htaccess (placeholder __CSP_SCRIPT_HASHES__).
// Nuxt's import map and window.__NUXT__ config change every build, so this must run after `nuxt generate`.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = '.output/public'
const htaccess = join(root, '.htaccess')
const PLACEHOLDER = '__CSP_SCRIPT_HASHES__'
const NON_EXECUTABLE = /type\s*=\s*["']?application\/(?:ld\+)?json/i

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      return entry.name === '_nuxt' ? [] : htmlFiles(path)
    }
    return entry.name.endsWith('.html') ? [path] : []
  })
}

const hashes = new Set()
for (const file of htmlFiles(root)) {
  for (const [, attrs, body] of readFileSync(file, 'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\ssrc\s*=/i.test(attrs) || NON_EXECUTABLE.test(attrs) || body.length === 0) {
      continue
    }
    hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`)
  }
}

const config = readFileSync(htaccess, 'utf8')
if (!config.includes(PLACEHOLDER)) {
  console.error(`csp-hashes: ${PLACEHOLDER} not found in ${htaccess}`)
  process.exit(1)
}
if (hashes.size === 0) {
  console.error('csp-hashes: no inline scripts found; refusing to write an empty list')
  process.exit(1)
}
writeFileSync(htaccess, config.replaceAll(PLACEHOLDER, [...hashes].join(' ')))
console.log(`csp-hashes: wrote ${hashes.size} script hash(es) to ${htaccess}`)
