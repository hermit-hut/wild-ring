// The actual fur, binding and feathers travel on this helical skin.
// Positions are sampled at material coordinates, so a pressure wave moves
// turns apart without sliding the texture or changing the end attachments.
import { V, sin, cos, TAU, PI, clamp, smooth, mix } from './math.js'

export const slices = 144
const styles = [
  // turns, coil radius, wire scale, resting length, travelling wave, pitch offset
  [6.94, 0.397, 0.827, 1.34, 0.134, 0.76],
  [5.84, 0.369, 0.672, 1.84, 0.168, 0.39],
  [7.09, 0.409, 0.807, 1.87, 0.157, -0.28],
  [5.91, 0.318, 0.93, 0.23, 0.089, 0.24],
]
export function stations(keys) {
  let out = [keys[0]]
  for (let i = 1; i < keys.length; i++) {
    let a = keys[i - 1],
      b = keys[i]
    let n = Math.ceil(((b[0] - a[0]) * slices) / 1.75)
    for (let j = 1; j <= n; j++) {
      let v = [mix(a[0], b[0], j / n)]
      for (let k = 1; k < Math.max(a.length, b.length); k++) v.push(mix(a[k] || 0, b[k] || 0, j / n))
      out.push(v)
    }
  }
  return out
}
export function makeFrames() {
  return Array.from({ length: slices + 1 }, () => ({
    x: V(),
    z: V(),
    t: V(),
    p: V(),
    axis: V(),
    radial: V(),
  }))
}
export function wind(frames, id, side, A, B, C, D, roll, attack) {
  const [turns, radius, gauge, rest, amplitude, offset] = styles[id]
  const chord = A.distanceTo(D)
  const back = attack?.phase === 'back'
  const phase = attack ? clamp(attack.timer / attack.duration) : 0

  const open = attack && attack.phase !== 'load' ? smooth((chord - rest) / 1.69) : 0
  const power = attack?.super ? 1.093 : 1
  // Direction of the travelling wave reverses on recoil. Both the phase
  // and the end displacement agree exactly at the change of direction.
  const travel = back ? (attack.unwindOrigin ?? 1) - 1.37 * phase : phase
  const x0 = V(cos(roll), 0, -sin(roll)),
    up = V(0, 1, 0)
  const r0 = V().subVectors(D, A).normalize()
  const lateral = V().crossVectors(up, r0).normalize()
  if (lateral.lengthSq() < 0.5) lateral.copy(x0)
  up.crossVectors(r0, lateral).normalize()
  for (let j = 0; j <= slices; j++) {
    let f = frames[j],
      u = j / slices,
      m = sin(PI * u)
    // A small longitudinal shift creates locally compressed and open turns.
    let v =
      u +
      open *
        m *
        (0.027 * sin(TAU * (u * 0.85 - travel + 0.124)) + 0.006 * sin(TAU * (1.83 * u + travel)))
    let r = 1 - v
    f.p
      .copy(A)
      .multiplyScalar(r * r * r)
      .addScaledVector(B, 3 * v * r * r)
      .addScaledVector(C, 3 * v * v * r)
      .addScaledVector(D, v * v * v)
    f.axis
      .copy(B)
      .sub(A)
      .multiplyScalar(r * r)
      .addScaledVector(C, 2 * v * r - v * v)
      .addScaledVector(B, -2 * v * r)
      .addScaledVector(D, v * v)
      .multiplyScalar(3 / 1.75)
    if (open > 0 && j > 0 && j < slices) {
      let cap = smooth(u / 0.104) * smooth((1 - u) / 0.11)
      let envelope = cap * open
      let frequency = TAU * (u * 1.28 - 1.28 * travel)
      let angle = side * (TAU * turns * u + offset + 1.27 * travel + 0.23 * sin(frequency))
      let rad =
        radius * envelope * power * (1 + 0.164 * sin(frequency) + 0.19 * (1 - smooth((chord - 2) / 4)))
      f.radial.copy(lateral).multiplyScalar(cos(angle)).addScaledVector(up, sin(angle))
      // Rake the coils back into the direction of tension. This exposes the
      // reverse side of each winding even as the camera approaches broadside.
      f.p
        .addScaledVector(f.radial, rad)
        .addScaledVector(r0, -0.48 * rad * cos(angle))
        .addScaledVector(up, open * m * amplitude * sin(frequency + 0.91))
        .addScaledVector(lateral, side * open * m * amplitude * cos(frequency))
    }
    f.thickness = 1 - open * (1 - gauge) * smooth(u / 0.124) * smooth((1 - u) / 0.13)
  }
  // Parallel transport through the helix instead of twisting a flat strip.
  // Use the smooth spine for the glove and wing orientation, even at full reach.
  for (let j = 0; j <= slices; j++) {
    let { x, z, t, axis, thickness } = frames[j]
    if (open && j && j < slices) {
      t.copy(frames[j + 1].p)
        .sub(frames[j - 1].p)
        .multiplyScalar(slices / 3.5)
    } else t.copy(axis)
    let length = t.length()
    if (length < 1e-5) t.copy(r0)
    t.normalize()
    z.crossVectors(x0, t)
    if (z.lengthSq() < 0.00001) z.crossVectors(Math.abs(t.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), t)
    z.normalize()
    x.crossVectors(t, z).normalize()
    x0.copy(x)
    x.multiplyScalar(thickness)
    z.multiplyScalar(thickness)
    t.multiplyScalar(length)
  }
  return open
}

// The return passes the rest point once before the shoulder takes the tension.
export function rewind(u, connected = true) {
  // A miss carries past the mark. A hit sends an earlier compression pulse.
  let glide = connected ? 0 : 0.048 * sin(PI * clamp(u / 0.35)) ** 2
  let travel = smooth((u - (connected ? 0.014 : 0.089)) / (connected ? 0.825 : 0.801))
  return 1 + glide - travel - 0.037 * sin(PI * clamp((u - 0.68) / 0.32)) ** 2
}
