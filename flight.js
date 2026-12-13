// World-space punch simulation. A snap at the wrist follows a broad accelerating arc.
// Easing, lateral spin, steering and the collision sphere are shared by every skin.
import { V, clamp, PI, sin, smooth, exp, max, min, cos } from './math.js'
const front = (f) => V(sin(f.yaw), 0, cos(f.yaw))
const right = (f) => V(-cos(f.yaw), 0, sin(f.yaw))
export const range = (f) => [8.45, 8.1, 8.85, 6.82][f.id]
export function launch(f, o, goal) {
  const a = f.attack,
    d = f.pos.distanceTo(o.pos)
  a.ram = f.id === 3 && a.heavy
  a.phase = 'out'
  a.direction = front(f)
  a.right = right(f)
  a.lunge = a.ram ? clamp(d - 2.59, 0, a.super ? 9.7 : 5.58) : clamp((d - 3.5) * 0.057, 0, 0.28)
  a.timer = 0
  a.start = f.pos
    .clone()
    .addScaledVector(a.direction, [0.39, 0.1, 0.22, 0.46][f.id])
    .addScaledVector(a.right, -a.side * [1.19, 1.38, 0.86, 0.84][f.id])
  a.start.y = f.air + [2.19, 2.295, 3.18, 1.57][f.id] * f.cfg.height
  a.tip = a.start.clone()
  a.target.copy(goal)
  a.steer = 0
  a.spinRate = 0
  // Take the boxer's balance at launch. Step, height and combo rhythm all
  // influence the arc, while the resting target is still reproducible.
  a.bodyWave = 0.54 * sin(f.step * 0.58 + f.id * 0.73) + 0.46 * sin(f.combo * 2.11)
  a.bank = clamp(f.velocity.dot(a.right) * 0.26, -1, 1)
  a.liftOff = f.air
  a.bend = 0
  a.span = clamp((d - 2.32) / 5.4)
  a.duration =
    (a.super ? 0.128 : a.heavy ? 0.212 : 0.166) / f.cfg.tempo +
    (a.ram ? 0.053 : a.super ? 0.0165 : 0.0375) * max(0, min(d, 10) - 2.86)
  if (f.status.speed) a.duration *= 0.83
}
export function fly(f, o, goal, c, dt) {
  let a = f.attack,
    u = clamp(a.timer / a.duration)
  let travel = (smooth(u) - smooth((a.timer - dt) / a.duration)) * a.lunge
  f.pos.addScaledVector(a.direction, travel)
  if (u < 0.51 && !o.dodgeTime) {
    // Lock the height early so that a well-timed jump clears the hook.
    if (o.air > 0.08 && o.airTime < 0.18) goal.y = a.target.y
    a.target.lerp(goal, exp(dt, 21))
  }
  // Damped lateral steering keeps a change of direction continuous.
  if (!f.blue && u < 0.83) {
    a.spinRate += ((c.x - a.steer) * 331 - a.spinRate * 29) * dt
    a.steer += a.spinRate * dt
  }
  const speed = u * u * (2.46 - 1.46 * u)
  const swing = sin(PI * (0.57 * u + 0.43 * speed)),
    reach = range(f) + (a.super ? 1.72 : 0)
  let dest = a.target.clone().sub(f.pos)
  const ratio = min(1, reach / max(0.01, Math.hypot(dest.x, dest.z)))
  dest.x *= ratio
  dest.z *= ratio
  dest.add(f.pos)
  if (a.ram) {
    a.tip.copy(f.pos).addScaledVector(a.direction, 1.01 + 0.796 * speed)
    a.tip.y = 1.82 + f.air + (dest.y - 1.82 - f.air) * speed
    return
  }
  let bend = (0.34 + 1.13 * a.span) * (a.kind === 'hook' ? 1.64 : a.heavy ? 1.17 : 0.77)
  if (a.super) bend *= 1.31
  let lift = a.kind === 'upper' ? -0.99 : f.id === 1 ? 1.21 : f.id === 2 ? 0.62 : a.heavy ? 0.644 : 0.349
  let spin = a.super && f.id === 2 ? sin(u * PI * 2) * 0.39 : 0
  const curve = -a.side * bend * (1 + 0.185 * a.bodyWave)
  const whip = sin(2 * PI * speed) * swing
  a.bend = (curve + 1.394 * a.steer + 0.42 * a.bank) * swing - a.side * 0.247 * whip * a.span
  a.tip
    .copy(a.start)
    .lerp(dest, speed)
    .addScaledVector(a.right, a.bend + spin + 0.482 * a.steer * speed)
  a.tip.y +=
    swing * (lift * (0.29 + 0.71 * a.span) + 0.208 * a.bodyWave - 0.153 * a.liftOff) +
    whip * a.span * (f.id === 2 ? 0.257 : -0.132)
}
export function canConnect(f, o, goal) {
  let a = f.attack
  let limit = range(f) + (a.super ? 1.72 : 0)
  if (a.ram) limit = 2.25
  return (
    a.tip.distanceTo(goal) < (a.ram ? 0.82 : a.super ? 0.648 : 0.557) &&
    f.pos.distanceTo(o.pos) < limit + 1.06 &&
    o.dodgeTime <= 0.022
  )
}
