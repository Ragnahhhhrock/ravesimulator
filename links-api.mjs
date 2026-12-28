// YouTube links that people add to identified tracks, for dist/comments.js. A link belongs to the track ID comment
// that named the track and shows straight away. The first link stays here;
// changing or removing one is an edit to the track ID (marks-api.mjs), which anyone can make.
//   track_links(comment_id, video, ip_hash, saved_at)   video is the 11 characters YouTube knows it by
import { json, refuse, hash } from './camera-map-api.mjs'

export const LINKS_TABLE = `CREATE TABLE IF NOT EXISTS track_links (comment_id INTEGER PRIMARY KEY, video TEXT NOT NULL,
  ip_hash TEXT, saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`
const HOSTS = /^(www\.|m\.|music\.)?youtube(-nocookie)?\.com$/

// The video a YouTube address points to, or null if it is not the address of one video.
export function videoId(text) {
  let url
  const address = String(text ?? '').trim()
  try { url = new URL(/^https?:\/\//i.test(address) ? address : 'https://' + address) } catch { return null }
  const parts = url.pathname.split('/')
  const id = url.hostname === 'youtu.be' ? parts[1]
    : !HOSTS.test(url.hostname) ? null
    : parts[1] === 'watch' ? url.searchParams.get('v')
    : ['shorts', 'live', 'embed', 'v'].includes(parts[1]) ? parts[2] : null
  return /^[\w-]{11}$/.test(id ?? '') ? id : null
}

// Asks YouTube about the video. It answers 400 or 404 when there is no such video. Any other trouble, such as a video
// that cannot be embedded or YouTube being slow, is no reason to turn a link away.
export async function lookUp(video) {
  try {
    const watch = encodeURIComponent('https://www.youtube.com/watch?v=' + video)
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + watch, { signal: AbortSignal.timeout(4000) })
    if (r.status === 400 || r.status === 404) return { missing: true }
    return { title: r.ok ? String((await r.json()).title ?? '').slice(0, 200) : '' }
  } catch {
    return { title: '' }
  }
}

export async function links(request, env) {
  if (!env.DB) return refuse('Links are not set up.', 503)
  const db = env.DB
  const run = async (statement) => (await db.batch([db.prepare(LINKS_TABLE), statement]))[1]
  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return refuse('Links can only be added from the site.', 403)

  if (request.method === 'POST') {
    const text = await request.text()
    let input = null
    try { input = text.length <= 3000 ? JSON.parse(text) : null } catch {}
    if (!input || typeof input !== 'object' || !Number.isInteger(input.track)) return refuse('The link could not be read.')
    if (input.website) return refuse('The link could not be added.')
    const video = videoId(input.url)
    if (!video) return refuse('That is not a link to a YouTube video.')

    const found = await run(db.prepare(`SELECT l.video FROM comments c LEFT JOIN track_links l ON l.comment_id = c.id
      WHERE c.id = ? AND c.hidden = 0 AND c.is_id = 1`).bind(input.track))
    if (!found.results.length) return refuse('That track is no longer listed.', 404)
    const taken = (saved) => json({ error: 'Someone has already added a link for this track.', video: saved }, 409)
    if (found.results[0].video) return taken(found.results[0].video)
    const { missing, title } = await lookUp(video)
    if (missing) return refuse('YouTube has no video at that link. Check it and try again.')

    const address = await hash((request.headers.get('CF-Connecting-IP') || '') + '|ravesim-links')
    // Two people can add a link at the same moment. The first one saved stays.
    const saved = await run(db.prepare(`INSERT INTO track_links (comment_id, video, ip_hash) VALUES (?1, ?2, ?3)
      ON CONFLICT (comment_id) DO NOTHING RETURNING video`).bind(input.track, video, address))
    if (!saved.results.length) {
      return taken((await run(db.prepare('SELECT video FROM track_links WHERE comment_id = ?').bind(input.track))).results[0]?.video)
    }
    return json({ track: input.track, video, title }, 201)
  }

  return refuse('Method not allowed.', 405)
}
