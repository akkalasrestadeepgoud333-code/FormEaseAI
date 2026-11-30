#!/usr/bin/env node
// Runs the NEW backend (Cloudflare Worker) and the website together on this PC, so you can test
// changes before deploying them.  Usage:  npm run dev:local
//   website: http://localhost:5173      backend: http://localhost:8787
// The AI part uses your Cloudflare login (`npx wrangler login`). Without it, the agent still
// works with its built-in rules.
import { spawn, spawnSync } from 'node:child_process'

const run = (command, env = {}) =>
  spawn(command, { shell: true, stdio: 'inherit', env: { ...process.env, ...env } })

console.log('Preparing the local database…')
spawnSync('npx wrangler d1 execute formeaseai --local --file=worker/schema.sql --yes', { shell: true, stdio: 'inherit' })

console.log('\nStarting backend on http://localhost:8787 and website on http://localhost:5173 …\n')
const backend = run('npx wrangler dev --port 8787 --ip 127.0.0.1')
// The website calls its own address (/api/...) and Vite forwards it to the Worker, so no browser
// ever blocks a cross-port request.
const website = run('npx vite --port 5173', { VITE_API_URL: 'http://localhost:5173', FORMEASE_PROXY_TARGET: 'http://127.0.0.1:8787' })

const stop = () => {
  backend.kill()
  website.kill()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
backend.on('exit', (code) => {
  if (code) console.log(`\nBackend stopped (code ${code}). If it asked you to log in, run: npx wrangler login`)
})
