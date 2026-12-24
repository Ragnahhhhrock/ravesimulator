// Writes path.json for the camera map (dist/camera-map): the camcorder path from dist/main.js, the stretches that
// docs/camera-sync.md calls guessed or estimated, and where each two-minute piece of footage starts.
// Run after any change to eyePath or the guessed stretches: node tools/camera-map/build.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../../', import.meta.url))
const read = f => readFileSync(join(root, f), 'utf8')

const src = read('dist/main.js')
const from = src.indexOf('const eyePath=') + 'const eyePath='.length
const rows = Function('return ' + src.slice(from, src.indexOf(']];', from) + 2))()
const end = Number(/const eyeEnd=([\d.]+)/.exec(src)?.[1] ?? /eyeEnd=([\d.]+)/.exec(src)[1])

const secs = s => s.split(':').reduce((a, v) => a * 60 + Number(v), 0)
const guess = []
for (const line of read('docs/camera-sync.md').split('\n')) {
  if (!/^\| \d+ \|/.test(line)) continue
  // These sentences describe shots whose place is known, so their times are not guesses.
  const notes = line.split('|')[4].split(/From the stage front|The long view|Stage side shots/)[0]
  for (const m of notes.matchAll(/((?:\d+:)?\d+:\d\d) to ((?:\d+:)?\d+:\d\d)/g)) guess.push([secs(m[1]), secs(m[2])])
}

const clips = []
let start = 0
JSON.parse(read('dist/archive/clips.json')).slice(0, 7).forEach((c, i) => {
  for (let p = 0; p * 120 < c.pictureDuration - 0.5 && start + p * 120 < end; p++)
    clips.push([+(start + p * 120).toFixed(2), 't' + (i + 1) + '-' + String(p).padStart(2, '0'), +Math.min(120, c.pictureDuration - p * 120).toFixed(3)])
  start += c.fullDuration
})
writeFileSync(join(root, 'dist/camera-map/path.json'), JSON.stringify({ end, rows, guess, clips }))
console.log(rows.length, 'rows,', guess.length, 'guessed stretches,', clips.length, 'clips')
