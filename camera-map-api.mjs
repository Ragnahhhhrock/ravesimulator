// The camera map (dist/camera-map): where the camcorder was, and where the venue's objects stood. Anyone can set
// the camera's position: it is saved at once as a new row, so whatever it covers is still there if Mal undoes it. Object
// changes and notes from other people wait in map_suggestions until Mal approves or rejects them.
// Mal's own link carries a key, sent as X-Map-Key. Only its SHA-256 is kept here. To change the key, replace this hash.
// Tables, each with data as JSON written by the page:
//   camera_corrections(id, data, saved_at)  changes to the camera, the newest wins. Other people's have `by`, and
//                                           `open` until Mal has chosen to keep them
//   venue_objects(id, data, saved_at)       one row an object, in the form described in dist/objects.js
//   map_suggestions(id, kind, data, name, ip_hash, status, saved_at, decided_at)
//                                           kind is camera or object; status is pending, approved, rejected or saved, for a
//                                           camera position in use that Mal has not looked at yet
const KEY_HASH = '97300170c6d028302121549f184a335e7daf6efefd64fa405eb92db40b71e353'
const table = (name, columns) => `CREATE TABLE IF NOT EXISTS ${name} (id TEXT PRIMARY KEY, ${columns})`
const SAVED = 'data TEXT NOT NULL, saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP'
const TABLES = [
  table('camera_corrections', SAVED),
  table('venue_objects', SAVED),
  table('map_suggestions', `kind TEXT NOT NULL, ${SAVED}, name TEXT NOT NULL, ip_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', decided_at TEXT`)
]
const HOURLY = 40 // suggestions from one address
const WAITING = 2000 // suggestions waiting altogether
const ID = /^c[0-9a-z]{6,24}$/
const OBJECT_ID = /^[a-z][a-z0-9-]{1,30}$/
const SUGGESTION_ID = /^[0-9a-f-]{36}$/
const NUMBERS = ['start', 'end', 't', 'sx', 'sz', 'dx', 'dz', 'dd']
const LENS = ['dy', 'dp', 'df'] // height, tilt and zoom, absent from the first corrections
const POSE = ['x', 'y', 'z', 'dir', 'tilt', 'fov']
const PLACE = ['x', 'y', 'z', 'turn', 'w', 'h', 'd']

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
  })
export const refuse = (error, status = 400) => json({ error }, status)
export const clean = (value, max) =>
  String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
export async function hash(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// True for the key on Mal's own link. dist/marks.js uses the same one.
export const checkKey = async (key) => key !== '' && (await hash(key)) === KEY_HASH

// These keep only the fields the page uses, and return null for anything it could not have written.
const numbers = (from, keys) => {
  if (!from || typeof from !== 'object' || !keys.every((k) => Number.isFinite(from[k]) && Math.abs(from[k]) <= 20000)) return null
  return Object.fromEntries(keys.map((k) => [k, from[k]]))
}
function readCamera(c) {
  const base = numbers(c, NUMBERS)
  if (!base || !['move', 'ok', 'note'].includes(c.kind) || !['shot', 'spot'].includes(c.scope)) return null
  const out = { kind: c.kind, scope: c.scope, ...base, at: Date.now(), note: clean(c.note, 1000) }
  for (const k of LENS) if (c[k] !== undefined) { if (!Number.isFinite(c[k])) return null; out[k] = c[k] }
  if (c.time !== undefined) out.time = clean(c.time, 12)
  for (const k of ['was', 'now']) if (c[k] !== undefined) { out[k] = numbers(c[k], POSE); if (!out[k]) return null }
  return c.kind === 'move' && !out.now || c.kind === 'note' && !out.note ? null : out
}
// Other people's positions are used without a check by Mal, so they must be ones the page allows.
const sensible = (c) => {
  const { was, now } = c, within = (v, low, high) => v >= low && v <= high
  return !!was && c.start >= 0 && c.start <= c.t + 0.1 && c.t <= c.end && c.end <= 9300 &&
    within(now.x, -30, 16) && within(now.z, -19, 25) && within(now.y, 0, 6.5) && within(now.tilt, -91, 91) && within(now.fov, 3, 100) &&
    Math.abs(now.x - was.x - c.dx) < 0.05 && Math.abs(now.z - was.z - c.dz) < 0.05 &&
    Math.abs(c.dd) <= 720 && Math.abs(c.dy ?? 0) <= 10 && Math.abs(c.dp ?? 0) <= 180 && Math.abs(c.df ?? 0) <= 100
}
// The camera row made from a suggestion. The page works this out too.
const rowFor = (suggestion) => 'c' + suggestion.replace(/-/g, '').slice(0, 20)
const FROM_ROW = "'c' || substr(replace(id, '-', ''), 1, 20) = ?"
function readObject(o) {
  const place = numbers(o, PLACE)
  if (!place || typeof o.id !== 'string' || !OBJECT_ID.test(o.id)) return null
  if (['x', 'y', 'z'].some((k) => Math.abs(place[k]) > 60) || ['w', 'h', 'd'].some((k) => place[k] <= 0 || place[k] > 60)) return null
  return { id: o.id, kind: 'object', name: clean(o.name, 60), ...place, at: Date.now(), note: clean(o.note, 1000), was: numbers(o.was, PLACE) ?? undefined }
}

export async function cameraMap(request, env) {
  if (!env.DB) return refuse('Changes are not set up.', 503)
  const db = env.DB, key = request.headers.get('X-Map-Key') || ''
  const admin = await checkKey(key)
  if (key && !admin) return refuse('This link cannot save changes.', 403)
  const query = new URL(request.url).searchParams
  const ready = TABLES.map((sql) => db.prepare(sql))
  // Runs the statements and returns the results of those after the table checks.
  const run = async (...statements) => (await db.batch([...ready, ...statements])).slice(ready.length)
  const parse = (rows) => rows.results.map((r) => ({ ...JSON.parse(r.data), id: r.id }))
  const saveCamera = (c, id) => db.prepare('INSERT OR REPLACE INTO camera_corrections (id, data) VALUES (?, ?)').bind(id, JSON.stringify(c))
  const saveObject = (o) => db.prepare('INSERT OR REPLACE INTO venue_objects (id, data) VALUES (?, ?)').bind(o.id, JSON.stringify(o))

  if (request.method === 'GET') {
    const mine = (query.get('mine') || '').split(',').filter((id) => SUGGESTION_ID.test(id)).slice(0, 60)
    const [camera, objects, third] = await run(
      db.prepare('SELECT id, data FROM camera_corrections'), db.prepare('SELECT id, data FROM venue_objects'),
      admin
        ? db.prepare("SELECT id, kind, data, name, saved_at FROM map_suggestions WHERE status = 'pending' ORDER BY saved_at LIMIT 500")
        : db.prepare(`SELECT id, status FROM map_suggestions WHERE id IN (${mine.map(() => '?').join() || "''"})`).bind(...mine)
    )
    if (admin) {
      return json({
        corrections: parse(camera), objects: parse(objects),
        suggestions: third.results.map((r) => ({ id: r.id, kind: r.kind, name: r.name, saved_at: r.saved_at, data: JSON.parse(r.data) }))
      })
    }
    // Notes are for Mal, so visitors get the places only.
    const open = (rows) => parse(rows).filter((r) => r.kind !== 'note').map(({ note, by, ...r }) => ({ ...r, note: '' }))
    return json({ corrections: open(camera), objects: open(objects), mine: third.results })
  }

  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return refuse('Changes can only be sent from the site.', 403)

  if (request.method === 'POST') {
    const text = await request.text()
    let input = null
    try { input = text.length <= 6000 ? JSON.parse(text) : null } catch {}
    if (!input || typeof input !== 'object') return refuse('The change could not be read.')

    if (input.decide !== undefined) {
      if (!admin) return refuse('Only the admin can decide.', 403)
      if (!SUGGESTION_ID.test(input.decide) || typeof input.approve !== 'boolean') return refuse('That suggestion is not valid.')
      const [found] = await run(db.prepare("SELECT kind, data, name FROM map_suggestions WHERE id = ? AND status = 'pending'").bind(input.decide))
      const s = found.results[0]
      if (!s) return refuse('That suggestion has already been decided.', 404)
      const close = db.prepare("UPDATE map_suggestions SET status = ?, decided_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'")
        .bind(input.approve ? 'approved' : 'rejected', input.decide)
      if (!input.approve) { await run(close); return json({ decided: input.decide }) }
      // The page sends the change again, worked out afresh in case the camera path has moved since.
      const change = (s.kind === 'object' ? readObject : readCamera)(input.data ?? JSON.parse(s.data))
      if (!change || s.kind === 'object' && change.id !== JSON.parse(s.data).id) return refuse('The change could not be read.')
      change.by = s.name || 'A visitor'
      const id = rowFor(input.decide)
      await run(s.kind === 'object' ? saveObject(change) : saveCamera(change, id), close)
      return json({ decided: input.decide, id: s.kind === 'object' ? change.id : id, change })
    }

    if (input.keep !== undefined) {
      if (!admin) return refuse('Only the admin can decide.', 403)
      if (typeof input.keep !== 'string' || !ID.test(input.keep)) return refuse('That change is not valid.')
      await run(
        db.prepare("UPDATE camera_corrections SET data = json_remove(data, '$.open') WHERE id = ?").bind(input.keep),
        db.prepare(`UPDATE map_suggestions SET status = 'approved', decided_at = CURRENT_TIMESTAMP WHERE status = 'saved' AND ${FROM_ROW}`).bind(input.keep)
      )
      return json({ kept: input.keep })
    }

    const kind = input.kind === 'object' ? 'object' : 'camera'
    const change = kind === 'object' ? readObject(input) : readCamera(input)
    if (!change) return refuse('The change could not be read.')
    if (admin) {
      if (kind === 'camera' && !ID.test(input.id)) return refuse('The change could not be read.')
      await run(kind === 'object' ? saveObject(change) : saveCamera(change, input.id))
      return json({ saved: input.id }, 201)
    }
    if (input.website || kind === 'camera' && change.kind === 'ok') return refuse('The suggestion could not be sent.')
    const direct = change.kind === 'move'
    if (direct && !sensible(change)) return refuse('That position is not possible.')
    const address = await hash((request.headers.get('CF-Connecting-IP') || '') + '|ravesim-map')
    const [recent, waiting] = await run(
      db.prepare("SELECT COUNT(*) AS n FROM map_suggestions WHERE ip_hash = ? AND saved_at > datetime('now', '-1 hour')").bind(address),
      db.prepare("SELECT COUNT(*) AS n FROM map_suggestions WHERE status IN ('pending', 'saved')")
    )
    if (recent.results[0].n >= HOURLY || waiting.results[0].n >= WAITING) return refuse('Too many suggestions for now. Try again later.', 429)
    const id = crypto.randomUUID()
    const name = clean(input.from, 40)
    const note = db.prepare('INSERT INTO map_suggestions (id, kind, data, name, ip_hash, status) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, kind, JSON.stringify(change), name, address, direct ? 'saved' : 'pending')
    if (direct) {
      await run(note, saveCamera({ ...change, by: name || 'A visitor', open: true }, rowFor(id)))
      return json({ suggested: id, saved: rowFor(id), change: { ...change, open: true } }, 201)
    }
    await run(note)
    return json({ suggested: id }, 201)
  }

  if (request.method === 'DELETE') {
    // A suggestion's id is known only to the browser that sent it and to Mal, so it is enough to take it back.
    const suggestion = query.get('suggestion')
    if (suggestion !== null) {
      if (!SUGGESTION_ID.test(suggestion)) return refuse('That suggestion is not valid.')
      await run(
        db.prepare("DELETE FROM camera_corrections WHERE id = ? AND EXISTS (SELECT 1 FROM map_suggestions WHERE id = ? AND status = 'saved')").bind(rowFor(suggestion), suggestion),
        db.prepare("DELETE FROM map_suggestions WHERE id = ? AND status IN ('pending', 'saved')").bind(suggestion)
      )
      return json({ removed: suggestion })
    }
    if (!admin) return refuse('Only the admin can remove that.', 403)
    const object = query.get('object'), id = object ?? query.get('id') ?? ''
    if (!(object !== null ? OBJECT_ID : ID).test(id)) return refuse('That change is not valid.')
    await run(db.prepare(`DELETE FROM ${object !== null ? 'venue_objects' : 'camera_corrections'} WHERE id = ?`).bind(id))
    if (object === null) await run(db.prepare(`UPDATE map_suggestions SET status = 'rejected', decided_at = CURRENT_TIMESTAMP WHERE status IN ('saved', 'approved') AND ${FROM_ROW}`).bind(id))
    return json({ removed: id })
  }
  return refuse('Method not allowed.', 405)
}
