// Shared timestamped comments for dist/comments.js, stored in the D1 database bound as DB.
// Table: comments(id, tape, sec, name, body, created_at, ip_hash, hidden, discogs, is_id).
// is_id is 1 when the comment names a track (it then joins the playlist).
// discogs holds a Discogs release or master URL for a track ID, set by hand in D1.
// video, from track_links, is the YouTube video added for a track ID (links-api.mjs).
// A comment is hidden from the site with: UPDATE comments SET hidden = 1 WHERE id = ?;
// Deleting a track ID on the site does the same, so it can be put back. Only Mal can, known by the same key as on the
// camera map (camera-map-api.mjs): DELETE ?id=<id>, and POST {"restore": <id>} to undo it.
import { LINKS_TABLE } from './links-api.mjs'
import { checkKey } from './camera-map-api.mjs'
const TAPES = 7
const MAX_SEC = 2000

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  })

const clean = (value, max) =>
  String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

async function hash(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Hides a track ID, or shows it again. Its link and marks stay in their tables, so putting it back restores them too.
async function setHidden(request, env, id, hidden) {
  if (!(await checkKey(request.headers.get('X-Map-Key') || ''))) return json({ error: 'Only the admin can delete track IDs.' }, 403)
  if (!Number.isInteger(id) || id < 1) return json({ error: 'That track ID is not valid.' }, 400)
  const row = await env.DB.prepare('UPDATE comments SET hidden = ? WHERE id = ? AND is_id = 1 RETURNING id').bind(hidden, id).first()
  if (!row) return json({ error: 'That track ID is no longer there.' }, 404)
  return json(hidden ? { deleted: id } : { restored: id })
}

export async function comments(request, env) {
  if (!env.DB) return json({ error: 'Comments are not set up.' }, 503)

  if (request.method === 'GET') {
    const [, { results }] = await env.DB.batch([
      env.DB.prepare(LINKS_TABLE),
      env.DB.prepare(`SELECT c.id, c.tape, c.sec, c.name, c.body, c.created_at, c.discogs, c.is_id, l.video
        FROM comments c LEFT JOIN track_links l ON l.comment_id = c.id WHERE c.hidden = 0 ORDER BY c.tape, c.sec LIMIT 5000`)
    ])
    return json({ comments: results })
  }

  if (!['POST', 'DELETE'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405)
  if (request.headers.get('Origin') && new URL(request.headers.get('Origin')).host !== new URL(request.url).host) {
    return json({ error: 'Comments can only be changed from the site.' }, 403)
  }
  if (request.method === 'DELETE') return setHidden(request, env, Number(new URL(request.url).searchParams.get('id')), 1)

  let input
  try {
    input = await request.json()
  } catch {
    return json({ error: 'The comment could not be read.' }, 400)
  }
  if (input?.restore !== undefined) return setHidden(request, env, input.restore, 0)
  const tape = Number(input.tape)
  const sec = Math.round(Number(input.sec) * 10) / 10
  const name = clean(input.name, 40)
  const body = clean(input.body, 280)
  if (input.website) return json({ error: 'The comment could not be posted.' }, 400)
  if (!Number.isInteger(tape) || tape < 0 || tape >= TAPES || !(sec >= 0 && sec <= MAX_SEC)) {
    return json({ error: 'That point in the recording is not valid.' }, 400)
  }
  if (!name || !body) return json({ error: 'Add your name and a comment.' }, 400)

  const ipHash = await hash((request.headers.get('CF-Connecting-IP') || '') + '|ravesim-comments')
  const comment = await env.DB.prepare(
    'INSERT INTO comments (tape, sec, name, body, ip_hash, is_id) VALUES (?, ?, ?, ?, ?, ?) RETURNING id, tape, sec, name, body, created_at, discogs, is_id'
  ).bind(tape, sec, name, body, ipHash, input.isId === false ? 0 : 1).first()
  return json({ comment }, 201)
}
