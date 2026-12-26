// Start and stop times that people mark for tracks and DJ sets, for dist/marks.js. Mal's marks count straight away.
// Anyone else's wait in timeline_suggestions until Mal approves or rejects them. Mal is known by the same key as on
// the camera map (camera-map-api.mjs).
//   timeline_marks(id, tape, sec, by_name, saved_at)   id is the item's key, then :start or :stop
//   timeline_suggestions(id, item, start_tape, start_sec, stop_tape, stop_sec, name, ip_hash, status, saved_at, decided_at)
// Dragging a track ID's dot also moves that comment in the comments table. It is sent as d<comment id>:<the key of the
// track it now starts>, and a mark the dot left behind at its old moment goes with it.
// An item's key is t<tape>-<second> for a track in dist/tracklist.js, by its place there, c<comment id> for a track
// known only from a comment, and s-<name>-<which> for a set in dist/lineup.js.
import { json, refuse, clean, hash, checkKey } from './camera-map-api.mjs'
const TABLES = [
  `CREATE TABLE IF NOT EXISTS timeline_marks (id TEXT PRIMARY KEY, tape INTEGER NOT NULL, sec REAL NOT NULL, by_name TEXT,
    saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS timeline_suggestions (id TEXT PRIMARY KEY, item TEXT NOT NULL, start_tape INTEGER, start_sec REAL,
    stop_tape INTEGER, stop_sec REAL, name TEXT NOT NULL, ip_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, decided_at TEXT)`
]
const HOURLY = 60 // suggestions from one address
const WAITING = 2000 // suggestions waiting altogether
const DOT = /^d(\d{1,9}):(.+)$/
const ITEM = /^(t[0-6]-\d{1,4}(\.\d{1,2})?|c\d{1,9}|s-[a-z0-9-]{1,40})$/
const SUGGESTION = /^[0-9a-f-]{36}$/

// A moment, null if none was sent, or undefined if it is not one the page could have sent.
function readTime(t, item) {
  if (t === undefined || t === null) return null
  const sec = Math.round(t.sec * 10) / 10
  if (!Number.isInteger(t.tape) || t.tape < 0 || t.tape > 6 || typeof t.sec !== 'number' || !(sec >= 0 && sec <= 2000)) return undefined
  if (item[0] === 't' && Number(item[1]) !== t.tape) return undefined
  return { tape: t.tape, sec }
}

// What was marked, and the comment whose dot was dragged, if any. Null if the page could not have sent it.
function readItem(text) {
  const dot = DOT.exec(text), item = dot ? dot[2] : String(text ?? '')
  return ITEM.test(item) ? { item, dot: dot ? Number(dot[1]) : null } : null
}

export async function marks(request, env) {
  if (!env.DB) return refuse('Marking is not set up.', 503)
  const db = env.DB, key = request.headers.get('X-Map-Key') || '', admin = await checkKey(key)
  if (key && !admin) return refuse('This link cannot save times.', 403)
  const run = async (...statements) => (await db.batch([...TABLES.map((sql) => db.prepare(sql)), ...statements])).slice(TABLES.length)
  const moveDot = (dot, to) => [
    db.prepare(`DELETE FROM timeline_marks WHERE id LIKE '%:start' AND EXISTS
      (SELECT 1 FROM comments c WHERE c.id = ? AND c.tape = timeline_marks.tape AND ABS(c.sec - timeline_marks.sec) < 0.06)`).bind(dot),
    db.prepare('UPDATE comments SET tape = ?, sec = ? WHERE id = ?').bind(to.tape, to.sec, dot)
  ]
  const save = (item, start, stop, by, dot) => [...(dot && start ? moveDot(dot, start) : []), ...marksFor(item, start, stop, by)]
  const marksFor = (item, start, stop, by) => [['start', start], ['stop', stop]].filter(([, t]) => t).map(([end, t]) =>
    db.prepare('INSERT OR REPLACE INTO timeline_marks (id, tape, sec, by_name) VALUES (?, ?, ?, ?)').bind(item + ':' + end, t.tape, t.sec, by))

  if (request.method === 'GET') {
    const wanted = [db.prepare('SELECT id, tape, sec FROM timeline_marks')]
    if (admin) wanted.push(db.prepare("SELECT * FROM timeline_suggestions WHERE status = 'pending' ORDER BY saved_at LIMIT 500"))
    const [saved, waiting] = await run(...wanted)
    const time = (tape, sec) => (tape === null ? null : { tape, sec })
    return json({
      marks: saved.results,
      ...(admin && {
        suggestions: waiting.results.map((r) => ({
          id: r.id, item: r.item, name: r.name, start: time(r.start_tape, r.start_sec), stop: time(r.stop_tape, r.stop_sec)
        }))
      })
    })
  }

  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return refuse('Times can only be sent from the site.', 403)

  if (request.method === 'POST') {
    const text = await request.text()
    let input = null
    try { input = text.length <= 1000 ? JSON.parse(text) : null } catch {}
    if (!input || typeof input !== 'object') return refuse('The times could not be read.')

    if (input.decide !== undefined) {
      if (!admin) return refuse('Only the admin can decide.', 403)
      if (!SUGGESTION.test(input.decide) || typeof input.approve !== 'boolean') return refuse('That suggestion is not valid.')
      const [found] = await run(db.prepare("SELECT * FROM timeline_suggestions WHERE id = ? AND status = 'pending'").bind(input.decide))
      const s = found.results[0]
      if (!s) return refuse('That suggestion has already been decided.', 404)
      const start = s.start_tape === null ? null : { tape: s.start_tape, sec: s.start_sec }
      const stop = s.stop_tape === null ? null : { tape: s.stop_tape, sec: s.stop_sec }
      await run(
        ...(input.approve ? save(readItem(s.item).item, start, stop, s.name, readItem(s.item).dot) : []),
        db.prepare('UPDATE timeline_suggestions SET status = ?, decided_at = CURRENT_TIMESTAMP WHERE id = ?')
          .bind(input.approve ? 'approved' : 'rejected', input.decide)
      )
      return json({ decided: input.decide })
    }

    // Undo for a dragged dot: puts the comment and the marks the drag touched back as they were.
    if (input.undo !== undefined) {
      if (!admin) return refuse('Only the admin can undo.', 403)
      const u = readItem(input.undo), to = readTime(input.start, 'c'), back = Array.isArray(input.marks) ? input.marks.slice(0, 4) : []
      const old = back.map((m) => ({ item: String(m?.item ?? ''), start: readTime(m?.start, String(m?.item ?? '')) }))
      if (!u?.dot || !to || old.some((m) => !ITEM.test(m.item) || m.start === undefined)) return refuse('That move cannot be undone.')
      await run(...moveDot(u.dot, to), db.prepare('DELETE FROM timeline_marks WHERE id = ?').bind(u.item + ':start'),
        ...old.flatMap((m) => marksFor(m.item, m.start, null, null)))
      return json({ undone: u.dot })
    }

    const read = readItem(input.item)
    if (!read) return refuse('That track or set is not valid.')
    const { item, dot } = read
    if (dot) {
      const [found] = await run(db.prepare('SELECT id FROM comments WHERE id = ? AND hidden = 0 AND is_id = 1').bind(dot))
      if (!found.results.length || !input.start) return refuse('That track ID is no longer there.')
    }
    const start = readTime(input.start, item), stop = readTime(input.stop, item)
    if (start === undefined || stop === undefined || !start && !stop) return refuse('Those times are not valid.')
    if (start && stop && stop.tape * 1e4 + stop.sec <= start.tape * 1e4 + start.sec) return refuse('The stop has to come after the start.')
    if (admin) {
      await run(...save(item, start, stop, null, dot))
      return json({ saved: item }, 201)
    }
    const name = clean(input.name, 40)
    if (input.website) return refuse('The times could not be sent.')
    if (!name) return refuse('Add your name first.')
    const address = await hash((request.headers.get('CF-Connecting-IP') || '') + '|ravesim-marks')
    const [recent, waiting] = await run(
      db.prepare("SELECT COUNT(*) AS n FROM timeline_suggestions WHERE ip_hash = ? AND saved_at > datetime('now', '-1 hour')").bind(address),
      db.prepare("SELECT COUNT(*) AS n FROM timeline_suggestions WHERE status = 'pending'")
    )
    if (recent.results[0].n >= HOURLY || waiting.results[0].n >= WAITING) return refuse('Too many times sent for now. Try again later.', 429)
    await run(db.prepare(`INSERT INTO timeline_suggestions (id, item, start_tape, start_sec, stop_tape, stop_sec, name, ip_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), dot ? 'd' + dot + ':' + item : item, start?.tape ?? null, start?.sec ?? null,
      stop?.tape ?? null, stop?.sec ?? null, name, address))
    return json({ suggested: item }, 201)
  }

  if (request.method === 'DELETE') {
    if (!admin) return refuse('Only the admin can remove that.', 403)
    const item = new URL(request.url).searchParams.get('item') || ''
    if (!ITEM.test(item)) return refuse('That track or set is not valid.')
    await run(db.prepare('DELETE FROM timeline_marks WHERE id IN (?, ?)').bind(item + ':start', item + ':stop'))
    return json({ removed: item })
  }
  return refuse('Method not allowed.', 405)
}
