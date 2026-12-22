// The Ravers counter for dist/ravers.js: how many browsers have ever opened the site.
// Each browser keeps a random ID and is counted once, however often it comes back. Only
// that ID and the first visit time are stored, in the same D1 database as the comments.
// Table: ravers(n, visitor, created_at). n numbers the ravers in order of arrival, so the
// highest n is the total and reading it never scans the table.
const TABLE =
  'CREATE TABLE IF NOT EXISTS ravers (n INTEGER PRIMARY KEY, visitor TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const BOT = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit/i

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  })

export async function ravers(request, env) {
  if (!env.DB) return json({ error: 'The counter is not set up.' }, 503)
  if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405)

  const steps = [env.DB.prepare(TABLE)]
  if (request.method === 'POST') {
    const origin = request.headers.get('Origin')
    if (origin && origin !== new URL(request.url).origin) {
      return json({ error: 'Visits can only be counted from the site.' }, 403)
    }
    const { visitor } = (await request.json().catch(() => null)) ?? {}
    if (typeof visitor !== 'string' || !ID.test(visitor)) return json({ error: 'The visit could not be read.' }, 400)
    // Search engines and link previews see the total but are not counted.
    if (!BOT.test(request.headers.get('User-Agent') || 'bot')) {
      steps.push(env.DB.prepare('INSERT OR IGNORE INTO ravers (visitor) VALUES (?)').bind(visitor))
    }
  }
  steps.push(env.DB.prepare('SELECT COALESCE(MAX(n), 0) AS total FROM ravers'))
  const results = await env.DB.batch(steps)
  return json({ ravers: results.at(-1).results[0].total })
}
