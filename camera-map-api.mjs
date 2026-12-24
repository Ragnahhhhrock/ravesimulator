// Mal's corrections to the camera map (dist/camera-map), stored in the same D1 database as the comments.
// The page is unlisted but anyone with its address can look at it. Reading and saving corrections needs the
// key in Mal's own link; only the key's SHA-256 is kept here. To change the key, replace this hash.
// Table: camera_corrections(id, data, saved_at). data is the correction as JSON, written by the page.
const KEY_HASH = '97300170c6d028302121549f184a335e7daf6efefd64fa405eb92db40b71e353'
const TABLE =
  'CREATE TABLE IF NOT EXISTS camera_corrections (id TEXT PRIMARY KEY, data TEXT NOT NULL, saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
const ID = /^c[0-9a-z]{6,24}$/
const NUMBERS = ['start', 'end', 't', 'sx', 'sz', 'dx', 'dz', 'dd', 'at']
const LENS = ['dy', 'dp', 'df'] // height, tilt and zoom, absent from the first corrections

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
  })

async function allowed(request) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(request.headers.get('X-Map-Key') || ''))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('') === KEY_HASH
}

export async function cameraMap(request, env) {
  if (!env.DB) return json({ error: 'Corrections are not set up.' }, 503)
  if (!(await allowed(request))) return json({ error: 'This link cannot save corrections.' }, 403)
  const table = env.DB.prepare(TABLE)

  if (request.method === 'GET') {
    const [, rows] = await env.DB.batch([table, env.DB.prepare('SELECT id, data FROM camera_corrections')])
    return json({ corrections: rows.results.map((r) => ({ ...JSON.parse(r.data), id: r.id })) })
  }

  if (request.method === 'POST') {
    const c = await request.json().catch(() => null)
    const valid =
      c && typeof c === 'object' && ID.test(c.id) && ['move', 'ok', 'note'].includes(c.kind) &&
      ['shot', 'spot'].includes(c.scope) && NUMBERS.every((k) => Number.isFinite(c[k])) &&
      LENS.every((k) => c[k] === undefined || Number.isFinite(c[k])) &&
      typeof c.note === 'string' && c.note.length <= 1000
    const data = valid ? JSON.stringify(c) : ''
    if (!valid || data.length > 4000) return json({ error: 'The correction could not be read.' }, 400)
    await env.DB.batch([table, env.DB.prepare('INSERT OR REPLACE INTO camera_corrections (id, data) VALUES (?, ?)').bind(c.id, data)])
    return json({ saved: c.id }, 201)
  }

  if (request.method === 'DELETE') {
    const id = new URL(request.url).searchParams.get('id') || ''
    if (!ID.test(id)) return json({ error: 'That correction is not valid.' }, 400)
    await env.DB.batch([table, env.DB.prepare('DELETE FROM camera_corrections WHERE id = ?').bind(id)])
    return json({ removed: id })
  }
  return json({ error: 'Method not allowed.' }, 405)
}
