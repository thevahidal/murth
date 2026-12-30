// Breaks an arc of light with a comet. Plays by itself until someone takes over
const g = new Float32Array(48), trail = [], WIDTH = .21, SIZE = .035
let x = 0, y = 0, vx = 0, vy = 0, speed = 1, idle = 99, wait = 0, resting = 0, clock = 0, aim = 0
const serve = () => { x = g[2]; y = g[4] + .06; const a = Math.PI / 2 + (Math.random() - .5) * .9; vx = Math.cos(a); vy = Math.sin(a); speed = 1; wait = .7; trail.length = 0 }
const left = () => { let n = 0; for (let i = 16; i < 40; i++) if (g[i] <= 0) n++; return n }

function step(dt, hand, aspect) {
  const unit = g[3] = Math.min(.92, aspect * 1.15), top = aspect / unit, low = g[4] = Math.max(-top, -1) + .06, middle = g[5] = Math.min(top, 1.35) - .93
  if (!vy) serve()
  clock += dt; idle = hand.moved ? 0 : idle + dt
  const mine = idle < 6
  if (!mine) aim = x + .12 * Math.sin(clock * 2.3)
  else if (hand.keys) aim = g[2] + hand.keys * dt * 9
  else if (hand.moved) aim = hand.x / unit
  g[2] += (Math.max(-1 + WIDTH, Math.min(1 - WIDTH, aim)) - g[2]) * Math.min(1, dt * (mine ? 22 : 7))
  g[14] *= Math.exp(-dt * 5)
  for (let i = 16; i < 40; i++) if (g[i]) g[i] = g[i] > 0 ? Math.min(6, g[i] + dt) : Math.min(0, g[i] + dt * .8)
  if (wait > 0) { wait -= dt; x = g[2]; y = low + .06 }
  else for (let n = 0; n < 4; n++) {
    const wasX = x, wasY = y; x += vx * speed * dt / 4; y += vy * speed * dt / 4
    if (Math.abs(x) > 1 - SIZE && x * vx > 0) vx = -vx
    if (y > top - SIZE && vy > 0) vy = -vy
    if (vy < 0 && y < low + SIZE && wasY >= low - .02 && Math.abs(x - g[2]) < WIDTH + SIZE) {
      const a = Math.PI / 2 - (x - g[2]) / WIDTH * .95; vx = Math.cos(a); vy = Math.sin(a); speed = Math.min(1.9, speed + .04); g[14] = 1
    }
    const r = Math.hypot(x, y - middle), was = Math.hypot(wasX, wasY - middle), a = Math.atan2(y - middle, x) * 180 / Math.PI
    for (let ring = 0; ring < 3; ring++) {
      const near = .55 + .16 * ring, seg = Math.floor((a - 10) / 20), i = 16 + ring * 8 + seg
      if (Math.abs(r - near) > .05 + SIZE || seg < 0 || seg > 7 || g[i] !== 0) continue
      g[i] = .001
      // Off the face it bounces back; through a gap's side it slides along
      let nx = x / r, ny = (y - middle) / r; if (Math.abs(was - near) <= .05 + SIZE) [nx, ny] = [-ny, nx]
      const dot = vx * nx + vy * ny; vx -= 2 * dot * nx; vy -= 2 * dot * ny
      if (Math.abs(vy) < .18) { vy = vy < 0 ? -.18 : .18; const l = Math.hypot(vx, vy); vx /= l; vy /= l }
      break
    }
    if (y < low - .35) { serve(); for (let i = 16, back = 3; i < 40 && back; i++) if (g[i] > 1) { g[i] = -1; back-- } }
  }
  const n = left()
  if (!n) { resting += dt; if (resting > 3) { resting = 0; for (let i = 16; i < 40; i++) g[i] = -1 - Math.random() * .6; serve() } }
  trail.unshift(x, y); trail.length = Math.min(trail.length, 60)
  g[0] = x; g[1] = y
  for (let i = 0; i < 4; i++) { const k = Math.min(trail.length - 2, (i + 1) * 12); g[6 + i * 2] = trail[k]; g[7 + i * 2] = trail[k + 1] }
  step.say = !mine ? clock > 6 ? 'Move, and it’s yours.' : '' : n ? `${n} to go` : 'You cleared the sky.'
  return g
}
return step
