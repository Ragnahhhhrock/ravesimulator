// Serve single byte ranges for browser media seeks when the asset binding
// returns the whole recording. Each footage file is under 9 MB and each sound file under 16 MB.
import { comments } from './comments-api.mjs'
import { links } from './links-api.mjs'
import { ravers } from './ravers-api.mjs'
import { marks } from './marks-api.mjs'
import { cameraMap } from './camera-map-api.mjs'

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/comments') return comments(request, env)
    if (new URL(request.url).pathname === '/api/links') return links(request, env)
    if (new URL(request.url).pathname === '/api/ravers') return ravers(request, env)
    if (new URL(request.url).pathname === '/api/marks') return marks(request, env)
    if (new URL(request.url).pathname === '/api/camera-map') return cameraMap(request, env)
    if (new URL(request.url).pathname === '/api/analytics') {
      return Response.json({ id: env.GA_MEASUREMENT_ID || null }, { headers: { 'Cache-Control': 'no-store' } })
    }
    const response = await env.ASSETS.fetch(request)
    if (response.status !== 200 || !/\.(ogg|mp4)$/i.test(new URL(request.url).pathname)) {
      return response
    }

    const headers = new Headers(response.headers)
    headers.set('Accept-Ranges', 'bytes')
    const full = () => new Response(response.body, { status: 200, headers })
    const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range') || '')
    const validator = request.headers.get('If-Range')
    if (request.method !== 'GET' || !range || (!range[1] && !range[2])) return full()
    if (validator && validator !== headers.get('ETag') && validator !== headers.get('Last-Modified')) {
      return full()
    }

    const buffer = await response.arrayBuffer()
    const size = buffer.byteLength
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1
    if (start > end) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': 'bytes */' + size, 'Accept-Ranges': 'bytes' }
      })
    }
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
    headers.set('Content-Length', String(end - start + 1))
    return new Response(new Uint8Array(buffer, start, end - start + 1), { status: 206, headers })
  }
}
