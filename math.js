import * as T from 'three'
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  TAU = Math.PI * 2,
  { sin, cos, abs, min, max, sqrt, pow, atan2, PI } = Math,
  clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  mix = (a, b, k) => a + (b - a) * k,
  smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  exp = (dt, k = 10) => 1 - Math.exp(-k * dt)
