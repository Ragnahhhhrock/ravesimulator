// Writes objects.json for the camera map (dist/camera-map): every movable object named with item() in dist/main.js, its
// place and size as built, and the boxes, balls and cylinders it is made of. It opens the site in Chromium, so it needs
// Playwright. Run after adding, moving or renaming an object: node tools/camera-map/objects.mjs
import { createServer } from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const { chromium } = createRequire(import.meta.url)('playwright')
const dist = fileURLToPath(new URL('../../dist/', import.meta.url))
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' }
const server = createServer(async (q, s) => {
  const path = new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')
  try {
    const body = await readFile(dist + path)
    s.writeHead(200, { 'Content-Type': types[path.split('.').pop()] ?? 'application/octet-stream' }).end(body)
  } catch {
    s.writeHead(404).end()
  }
}).listen(0)
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 200, height: 150 } })
  // The model is wanted, not the picture, so it is never drawn.
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0 })
  page.on('pageerror', (e) => console.error('page error:', e.message))
  await page.goto(`http://localhost:${server.address().port}/`)
  await page.waitForFunction(() => window.raveDebug, null, { timeout: 60000 })
  const cut = (n) => +n.toFixed(3)
  const items = (await page.evaluate(() => window.raveDebug.objects)).map((o) => ({
    ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? cut(v) : v])),
    parts: o.parts.map((p) => p.map(cut))
  }))
  const lost = items.filter((o) => ![o.x, o.y, o.z, o.w, o.h, o.d].every(Number.isFinite))
  if (lost.length) throw new Error('Nothing was built for: ' + lost.map((o) => o.id).join(', '))
  await writeFile(dist + 'camera-map/objects.json', '[\n' + items.map((o) => JSON.stringify(o)).join(',\n') + '\n]\n')
  console.log(items.length, 'objects,', items.reduce((n, o) => n + o.parts.length, 0), 'parts')
} finally {
  await browser.close()
  server.close()
}
