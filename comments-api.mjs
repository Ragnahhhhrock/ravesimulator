// Shared timestamped comments for dist/comments.js, stored in the D1 database bound as DB.
// Table: comments(id, tape, sec, name, body, created_at, ip_hash, hidden).
// A comment is hidden from the site with: UPDATE comments SET hidden = 1 WHERE id = ?;
const TAPES = 7
const MAX_SEC = 2000
const PER_TEN_MINUTES = 6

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

export async function comments(request, env) {
  if (!env.DB) return json({ error: 'Comments are not set up.' }, 503)

  if (request.method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT id, tape, sec, name, body, created_at FROM comments WHERE hidden = 0 ORDER BY tape, sec LIMIT 5000'
    ).all()
    return json({ comments: results })
  }

  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405)
  if (request.headers.get('Origin') && new URL(request.headers.get('Origin')).host !== new URL(request.url).host) {
    return json({ error: 'Comments can only be posted from the site.' }, 403)
  }

  let input
  try {
    input = await request.json()
  } catch {
    return json({ error: 'The comment could not be read.' }, 400)
  }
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
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM comments WHERE ip_hash = ? AND created_at > datetime('now', '-10 minutes')"
  ).bind(ipHash).first()
  if (recent.n >= PER_TEN_MINUTES) return json({ error: 'Too many comments in a short time. Try again in a few minutes.' }, 429)

  const comment = await env.DB.prepare(
    'INSERT INTO comments (tape, sec, name, body, ip_hash) VALUES (?, ?, ?, ?, ?) RETURNING id, tape, sec, name, body, created_at'
  ).bind(tape, sec, name, body, ipHash).first()
  return json({ comment }, 201)
}
