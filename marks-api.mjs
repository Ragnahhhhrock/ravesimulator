// Start and stop times that people mark for tracks and DJ sets, for dist/marks.js, and edits to a track ID, for
// dist/comments.js. Anyone's go on the timeline straight away, with no approval: that is Mal's rule (28 December 2026).
//   timeline_marks(id, tape, sec, by_name, saved_at)   id is the item's key, then :start or :stop
//   edit_history(id, item, was, sent, by_name, ip_hash, saved_at, undone)   what each edit replaced, so it can be undone
// An edit to a track ID is sent as d<comment id>:<the key of its track>, and can also change its name (body) and its link
// (url, empty to remove it). A new start moves that comment too, and a mark it leaves behind at its old moment goes with it.
// Dragging a track ID's dot sends the same thing with only a start.
// An item's key is t<tape>-<second> for a track in dist/tracklist.js, by its place there, c<comment id> for a track
// known only from a comment, and s-<name>-<which> for a set in dist/lineup.js.
// The timeline_suggestions table is left from when times waited for approval. Nothing reads it.
import { json, refuse, clean, hash, checkKey } from './camera-map-api.mjs'
import { LINKS_TABLE, videoId, lookUp } from './links-api.mjs'
export const HISTORY_TABLE = `CREATE TABLE IF NOT EXISTS edit_history (id TEXT PRIMARY KEY, item TEXT NOT NULL, was TEXT NOT NULL,
  sent TEXT NOT NULL, by_name TEXT, ip_hash TEXT NOT NULL, saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, undone INTEGER NOT NULL DEFAULT 0)`
const TABLES = [
  `CREATE TABLE IF NOT EXISTS timeline_marks (id TEXT PRIMARY KEY, tape INTEGER NOT NULL, sec REAL NOT NULL, by_name TEXT,
    saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  HISTORY_TABLE,
  LINKS_TABLE
]
const HOURLY = 200 // edits from one address, Mal's aside
const DOT = /^d(\d{1,9}):(.+)$/
const ITEM = /^(t[0-6]-\d{1,4}(\.\d{1,2})?|c\d{1,9}|s-[a-z0-9-]{1,40})$/
const EDIT = /^[0-9a-f-]{36}$/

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
  const marksFor = (item, start, stop, by) => [['start', start], ['stop', stop]].filter(([, t]) => t).map(([end, t]) =>
    db.prepare('INSERT OR REPLACE INTO timeline_marks (id, tape, sec, by_name) VALUES (?, ?, ?, ?)').bind(item + ':' + end, t.tape, t.sec, by))
  const clearMarks = (item) => db.prepare('DELETE FROM timeline_marks WHERE id IN (?, ?)').bind(item + ':start', item + ':stop')
  const moveDot = (dot, to) => [
    db.prepare(`DELETE FROM timeline_marks WHERE id LIKE '%:start' AND EXISTS
      (SELECT 1 FROM comments c WHERE c.id = ? AND c.tape = timeline_marks.tape AND ABS(c.sec - timeline_marks.sec) < 0.06)`).bind(dot),
    db.prepare('UPDATE comments SET tape = ?, sec = ? WHERE id = ?').bind(to.tape, to.sec, dot)
  ]
  const setLink = (dot, video, address) => video
    ? db.prepare('INSERT OR REPLACE INTO track_links (comment_id, video, ip_hash) VALUES (?, ?, ?)').bind(dot, video, address)
    : db.prepare('DELETE FROM track_links WHERE comment_id = ?').bind(dot)

  if (request.method === 'GET') {
    const [saved] = await run(db.prepare('SELECT id, tape, sec FROM timeline_marks'))
    return json({ marks: saved.results, ...(admin && { admin }) })
  }
  if (!['POST', 'DELETE'].includes(request.method)) return refuse('Method not allowed.', 405)

  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return refuse('Times can only be sent from the site.', 403)
  let input = null
  if (request.method === 'DELETE') input = { item: new URL(request.url).searchParams.get('item') || '' }
  else {
    const text = await request.text()
    try { input = text.length <= 3000 ? JSON.parse(text) : null } catch {}
  }
  if (!input || typeof input !== 'object') return refuse('The times could not be read.')
  if (input.website) return refuse('The times could not be sent.')

  // Puts everything an edit changed back as it was. The id is only known to the browser that made the edit.
  if (input.undo !== undefined) {
    if (!EDIT.test(input.undo)) return refuse('That edit cannot be undone.')
    const [found] = await run(db.prepare('SELECT item, was FROM edit_history WHERE id = ? AND undone = 0').bind(input.undo))
    if (!found.results.length) return refuse('That edit has already been undone.', 404)
    const edited = readItem(found.results[0].item)
    if (!edited) return refuse('That edit cannot be undone.')
    const { item, dot } = edited, was = JSON.parse(found.results[0].was)
    await run(
      clearMarks(item),
      ...was.marks.map((m) => db.prepare('INSERT OR REPLACE INTO timeline_marks (id, tape, sec, by_name) VALUES (?, ?, ?, ?)').bind(m.id, m.tape, m.sec, m.by_name)),
      ...(dot ? [
        db.prepare('UPDATE comments SET tape = ?, sec = ?, body = ? WHERE id = ?').bind(was.id.tape, was.id.sec, was.id.body, dot),
        setLink(dot, was.id.video, null)
      ] : []),
      db.prepare('UPDATE edit_history SET undone = 1 WHERE id = ?').bind(input.undo)
    )
    return json({ undone: input.undo })
  }

  const read = readItem(input.item)
  if (!read) return refuse('That track or set is not valid.')
  const { item, dot } = read
  const address = await hash((request.headers.get('CF-Connecting-IP') || '') + '|ravesim-marks')
  const [comment, old, recent] = await run(
    db.prepare(`SELECT c.tape, c.sec, c.body, l.video FROM comments c LEFT JOIN track_links l ON l.comment_id = c.id
      WHERE c.id = ? AND c.hidden = 0 AND c.is_id = 1`).bind(dot ?? 0),
    db.prepare(`SELECT id, tape, sec, by_name FROM timeline_marks m WHERE id IN (?, ?) OR id LIKE '%:start' AND EXISTS
      (SELECT 1 FROM comments c WHERE c.id = ? AND c.tape = m.tape AND ABS(c.sec - m.sec) < 0.06)`).bind(item + ':start', item + ':stop', dot ?? 0),
    db.prepare("SELECT COUNT(*) AS n FROM edit_history WHERE ip_hash = ? AND saved_at > datetime('now', '-1 hour')").bind(address)
  )
  if (dot && !comment.results.length) return refuse('That track ID is no longer there.', 404)
  if (!admin && recent.results[0].n >= HOURLY) return refuse('Too many changes for now. Try again later.', 429)
  const was = comment.results[0], id = crypto.randomUUID(), by = clean(input.name, 40) || null
  const remember = db.prepare('INSERT INTO edit_history (id, item, was, sent, by_name, ip_hash) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, input.item, JSON.stringify({ marks: old.results, ...(dot && { id: was }) }), JSON.stringify(input), by, address)

  if (request.method === 'DELETE') {
    if (dot) return refuse('That track or set is not valid.')
    await run(remember, clearMarks(item))
    return json({ removed: item, edit: id })
  }

  const start = readTime(input.start, item), stop = readTime(input.stop, item)
  if (start === undefined || stop === undefined) return refuse('Those times are not valid.')
  if (start && stop && stop.tape * 1e4 + stop.sec <= start.tape * 1e4 + start.sec) return refuse('The end has to come after the start.')
  const body = dot && input.body !== undefined ? clean(input.body, 280) : null
  if (body === '') return refuse('Add the artist or the title first.')
  const url = dot && input.url !== undefined ? String(input.url ?? '').trim() : null, video = url ? videoId(url) : null
  if (url && !video) return refuse('That is not a link to a YouTube video.')
  if (!start && !stop && body === null && url === null) return refuse('Nothing was changed.')
  if (video && (await lookUp(video)).missing) return refuse('YouTube has no video at that link. Check it and try again.')
  await run(
    remember,
    ...(dot && start ? moveDot(dot, start) : []),
    ...marksFor(item, start, stop, by),
    ...(body === null ? [] : [db.prepare('UPDATE comments SET body = ? WHERE id = ?').bind(body, dot)]),
    ...(url === null ? [] : [setLink(dot, video, address)])
  )
  return json({ saved: item, edit: id }, 201)
}
