// Hand and sleeve share one wrist axis. Solve the elbow from the desired
// centre of the paw, including the depth of the cuff in the lower segment.
import { V, max, clamp, sqrt } from './math.js'

export function armChain(shoulder, palm, intent, pole, id, handScale) {
  const small = id === 2,
    depth = (id === 3 ? 0.167 : 0.153) * handScale
  const upper = small ? 0.411 : id === 3 ? 0.614 : 0.562
  const lower = (small ? 0.413 : id === 3 ? 0.527 : 0.488) + depth
  const line = palm.clone().sub(shoulder)
  const distance = max(0.001, line.length())
  line.divideScalar(distance)
  const along = clamp(
    (distance * distance + upper * upper - lower * lower) / (2 * distance),
    -upper * 0.59,
    distance * 0.67,
  )
  const h = upper * upper - along * along
  // Soften the transition through a straight elbow to avoid a single-frame snap.
  const offset = sqrt(0.5 * (h + sqrt(h * h + 0.0016)))
  let bias = pole.clone().addScaledVector(line, -pole.dot(line))
  if (bias.lengthSq() < 0.0001) bias.crossVectors(line, V(0, 0, 1))
  const elbow = shoulder.clone().addScaledVector(line, along).addScaledVector(bias.normalize(), offset)
  const axis = palm.clone().sub(elbow).normalize()
  const aim = axis.lerp(intent, 0.207).normalize()
  const wrist = palm.clone().addScaledVector(aim, -depth)
  return { wrist, elbow, aim }
}
// Soft contact constraints. Correct a near miss over a short approach zone
// instead of snapping to the collider on the first intersecting frame.
export function separate(p, q, r, amount = 1) {
  const axis = p.clone().sub(q)
  const d = axis.length()
  if (d >= r + 0.034 || !amount) return
  const t = r - d
  let pull = t > 0.034 ? t : (t + 0.034) ** 2 / 0.136
  if (d < 1e-6) axis.set(0, 0, 1)
  p.addScaledVector(axis.normalize(), pull * amount)
}
