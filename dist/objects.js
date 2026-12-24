// The venue's movable objects: furniture, equipment and decorations, but not the building. dist/main.js names each one
// where it is built, with item(id, name). An entry in `placed` moves, turns or resizes that object everywhere on the site.
// Mal sets these on the camera map (dist/camera-map), where they are saved until they are copied into `placed`.
//
// An entry is {x, y, z, turn, w, h, d}: the centre of its footprint and its underside in metres, degrees clockwise seen
// from above, then width, height and depth in metres along its own sides. An object that stands on another (`on`, such as
// a turntable on the DJ box) is given as if the one below had not been moved; carry() then takes it along.
export const placed = {}

// Turns a map offset clockwise, seen from above, with x to the right and z down the page.
export const spin = (x, z, deg) => {
  const a = (deg * Math.PI) / 180
  return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]
}
// Where p ends up once the object below it has gone from `base` to `now`. Its own size does not change.
export function carry(p, base, now) {
  const [u, v] = spin(p.x - base.x, p.z - base.z, -base.turn)
  const [x, z] = spin((u * now.w) / base.w, (v * now.d) / base.d, now.turn)
  return { ...p, x: now.x + x, z: now.z + z, y: now.y + ((p.y - base.y) * now.h) / base.h, turn: p.turn + now.turn - base.turn }
}
export const uncarry = (p, base, now) => carry(p, now, base)
export const same = (a, b) =>
  ['x', 'y', 'z', 'w', 'h', 'd'].every((k) => Math.abs(a[k] - b[k]) < 0.0015) && Math.abs(((((a.turn - b.turn) % 360) + 540) % 360) - 180) < 0.06
