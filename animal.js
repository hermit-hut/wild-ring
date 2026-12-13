import {
  T,
  V,
  PI,
  TAU,
  sin,
  cos,
  abs,
  max,
  min,
  pow,
  sqrt,
  clamp,
  mix,
  smooth,
  scene,
  group,
  mat,
  enamel,
  flat,
  black,
  carbon,
  iron,
  rim,
  rubber,
  ivory,
  mesh,
  box,
  ball,
  tube,
  hoop,
  link,
  loft,
  weld,
  glow,
  tex,
  grain,
  plane,
  rnd,
} from './core.js'
import { slices, stations, makeFrames, wind, rewind } from './spring.js'
import { armChain, separate } from './joints.js'
import { roster } from './roster.js'
const fuzz = tex(
  512,
  512,
  (c, w, h) => {
    c.fillStyle = '#d8d8d8'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 47000; i++) {
      let x = rnd() * w,
        y = rnd() * h,
        a = 0.35 * sin(x * 0.023) + 0.48 * sin(y * 0.056 + x * 0.017) + rnd() * 0.85 - 0.45
      c.strokeStyle = rnd() < 0.47 ? '#fff7' : '#03000343'
      c.lineWidth = rnd() * 0.89 + 0.32
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + sin(a) * 7, y + cos(a) * (3 + 10 * rnd()))
      c.stroke()
    }
  },
  false,
)
function fur(col, properties = {}) {
  let m = mat(col, 0, 0.99, { map: fuzz, bumpMap: fuzz, bumpScale: 0.0064, ...properties })
  m.userData.pelt = true
  return m
}
const soot = fur(0x21191b),
  char = fur(0x252533),
  cream = fur(0xffefd2),
  snow = fur(0xfffbf1),
  tan = fur(0x96604b),
  grey = fur(0xa59caf),
  coffee = fur(0x382220),
  pink = mat(0xe69496, 0, 0.57),
  skin = mat(0x382427, 0, 0.42),
  lip = mat(0x170e18, 0.03, 0.54),
  gum = mat(0x861f32, 0.05, 0.7),
  tooth = mat(0xfff3d1, 0.03, 0.34),
  gold = mat(0xffb441, 0.76, 0.245),
  ebony = mat(0x100912, 0.07, 0.25),
  light = flat(0xffffff, 4),
  gaze = mat(0xfff6d4, 0, 0.26),
  shine = mat(0x080512, 0.06, 0.14)
const strand = mat(0xffffff, 0, 1, { vertexColors: true, side: T.DoubleSide })
// Two-sided ribbons share the normal of the underlying pelt. Keep the tip side softly lit.
strand.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <normal_fragment_maps>',
      `
  #include <normal_fragment_maps>
  normal*=faceDirection;
 `,
    )
    .replace(
      '#include <opaque_fragment>',
      `
  float soft=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
  outgoingLight+=diffuseColor.rgb*soft*.34;
  #include <opaque_fragment>
 `,
    )
}
const hairTint = new T.Color()
function coat(g, density = 0, style = 'body') {
  weld(g)
  if (density <= 0) return g
  density *= 1.63
  // Root-to-tip tapered fibres, placed on each fur surface using barycentric samples.
  let ps = [],
    ns = [],
    cs = [],
    a = V(),
    b = V(),
    c = V(),
    ab = V(),
    ac = V(),
    n = V(),
    p = V(),
    axis = V(),
    flow = V(),
    q = V(),
    up = V(0, 1, 0)
  for (let obj of g.children) {
    let m = obj.material
    if (!m.userData.pelt) continue
    let {
      index,
      attributes: { position: P, normal: N },
    } = obj.geometry
    for (let j = 0; j < index.count; j += 3) {
      let i0 = index.getX(j),
        i1 = index.getX(j + 1),
        i2 = index.getX(j + 2)
      a.fromBufferAttribute(P, i0)
      b.fromBufferAttribute(P, i1)
      c.fromBufferAttribute(P, i2)
      let count = Math.floor(
        0.5 * ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() * density + rnd(),
      )
      if (!count) continue
      for (let k = 0; k < count; k++) {
        let u = rnd(),
          v = rnd()
        if (u + v > 1) {
          u = 1 - u
          v = 1 - v
        }
        p.copy(a)
          .multiplyScalar(1 - u - v)
          .addScaledVector(b, u)
          .addScaledVector(c, v)
        if (
          (style === 'sleeve' && p.y > 0.345) ||
          (style === 'shin' && p.y > 0.352) ||
          (style === 'leg' && p.y < 0.704) ||
          (style === 'upper' && p.y > 0.381 && p.y < 0.595)
        )
          continue
        n.fromBufferAttribute(N, i0)
          .multiplyScalar(1 - u - v)
          .addScaledVector(q.fromBufferAttribute(N, i1), u)
          .addScaledVector(q.fromBufferAttribute(N, i2), v)
          .normalize()
        let part = sin(24 * p.x + 4 * sin(13 * p.y) + p.z * 8),
          lock = cos(18 * p.z + 8 * p.y)
        flow.set(
          p.x * 0.88 + part * 0.234 + 0.41 * (rnd() - 0.5),
          -0.74 + 0.26 * sin(p.y * 8),
          -0.38 + lock * 0.16 + 0.34 * (rnd() - 0.5),
        )
        flow.addScaledVector(n, -flow.dot(n)).normalize()
        axis
          .crossVectors(flow, n)
          .normalize()
          .multiplyScalar(0.0027 + rnd() * 0.0049)
        let l =
          (0.025 + rnd() * 0.051) *
          (0.95 + 0.19 * part + 0.109 * lock) *
          (density > 7200 && p.z > 0.265 ? 0.63 : 1)
        if (style === 'pad' || style === 'tip') {
          if (p.z > 0.099) l *= 0.246
          if (p.z < -0.02) l *= 0.471
        }
        if (style === 'face' && p.z > 0.255) l *= 0.584
        if (style === 'brow') l *= 0.319
        if (style === 'ear') l *= 0.607
        if (style === 'fur') l *= 0.76
        let shade = (0.49 + rnd() * 0.59) * (0.914 + 0.149 * part + 0.135 * lock)
        for (let h of [-1, 1, 0]) {
          q.copy(p)
            .addScaledVector(axis, h)
            .addScaledVector(n, h ? -0.002 : l * 0.49)
            .addScaledVector(flow, h ? 0 : l)
          ps.push(q.x, q.y, q.z)
          ns.push(n.x, n.y, n.z)
          hairTint.copy(m.color)
          if (m.userData.pattern) {
            let uv = obj.geometry.attributes.uv
            let u0 = uv.getX(i0) * (1 - u - v) + uv.getX(i1) * u + uv.getX(i2) * v,
              v0 = uv.getY(i0) * (1 - u - v) + uv.getY(i1) * u + uv.getY(i2) * v
            hairTint.setHex(m.userData.pattern(u0, v0))
          }
          hairTint.multiplyScalar(shade * (h ? 0.54 : 1.41))
          cs.push(hairTint.r, hairTint.g, hairTint.b)
        }
      }
    }
  }
  if (ps.length) {
    let geo = new T.BufferGeometry()
    for (let [k, v] of [
      ['position', ps],
      ['normal', ns],
      ['color', cs],
    ])
      geo.setAttribute(k, new T.Float32BufferAttribute(v, 3))
    let o = mesh(g, geo, strand, 0, 0, 0, false)
    o.receiveShadow = true
  }
  return g
}
// Smooth swept shape, with an independent radius and optional flattening at each station.
function sweep(g, m, pts, aspect = 1, steps = 0, N = 10) {
  const line = new T.CatmullRomCurve3(pts.map((p) => V(...p))),
    segments = steps || max(7, pts.length * 4),
    frames = line.computeFrenetFrames(segments, false)
  const points = line.getSpacedPoints(segments),
    uv = [],
    positions = [],
    ids = []
  for (let i = 0; i <= segments; i++) {
    let t = i / segments,
      idx = line.getUtoTmapping(t) * (pts.length - 1),
      j = min(pts.length - 2, Math.floor(idx)),
      r = max(0.0002, mix(pts[j][3], pts[j + 1][3], idx - j))
    for (let h = 0; h <= N; h++) {
      let a = (h / N) * TAU,
        v = points[i]
          .clone()
          .addScaledVector(frames.normals[i], r * cos(a))
          .addScaledVector(frames.binormals[i], r * aspect * sin(a))
      positions.push(v.x, v.y, v.z)
      uv.push(h / N, t)
      let q = i * (N + 1) + h
      if (i * h) ids.push(q - N - 2, q - N - 1, q, q - N - 2, q, q - 1)
    }
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(ids)
  geo.computeVertexNormals()
  return mesh(g, geo, m)
}
function stripe(g, s, path, m = soot, steps = 0) {
  sweep(
    g,
    m,
    path.map(([x, y, z, r]) => [x * s, y, z, r]),
    1,
    steps,
  )
}
function ears(root, k, s) {
  const i = k.id
  let pivot = group(root, s * [0.407, 0.344, 0.135, 0.456][i], [0.431, 0.346, 0.331, 0.19][i], 0.028),
    g = group(pivot)
  if (i === 2 || i === 1) {
    return pivot
  } else if (i === 3) {
    sweep(
      g,
      k.coat,
      [
        [0, 0, 0, 0.057],
        [0.122, -0.03, 0.01, 0.118],
        [0.218, -0.017, 0.043, 0.096],
        [0.344, 0.03, 0.015, 0.001],
      ],
      0.65,
    )
    ball(g, tan, 0.171, -0.028, 0.077, 0.107, 0.058, 0.025)
    if (s > 0) hoop(g, gold, 0.253, -0.095, 0.039, 0.074, 0.012)
  } else {
    ball(g, soot, 0.052, 0.066, 0, i ? 0.194 : 0.157, i ? 0.181 : 0.166, 0.096)
    ball(g, i ? char : k.coat, 0.052, 0.061, 0.037, i ? 0.162 : 0.14, 0.137, 0.073)
    ball(g, i ? coffee : tan, 0.051, 0.064, 0.069, 0.108, 0.113, 0.049)
    if (!i) ball(g, cream, 0.052, 0.047, -0.076, 0.081, 0.074, 0.031)
  }
  g.scale.x = 1
  coat(g, 2700)
  g.scale.x = s
  return pivot
}
function eyePart(root, k, s) {
  let i = k.id,
    x = [0.196, 0.199, 0.181, 0.223][i],
    y = [0.038, 0.006, 0.039, 0.024][i],
    z = [0.34, 0.403, 0.322, 0.345][i]
  const socket = group(root, s * x, y, z)
  socket.rotation.y = s * (i === 3 ? 0.257 : 0.32)
  socket.rotation.z = s * (i === 2 ? 0.17 : 0.115)
  let eye = group(socket),
    large = [0.88, 0.906, 1.047, 0.794][i]
  eye.scale.setScalar(large)
  let orb = group(eye)
  ball(orb, lip, 0, 0, -0.008, 0.128, 0.103, 0.055)
  ball(orb, gaze, 0, 0.002, 0.009, 0.116, 0.088, 0.052)
  let iris = group(orb, -0.012 * s, -0.004, 0.03)
  let [base, shineCol] = [
    [0xb84a02, 0xffae0a],
    [0x89430a, 0xffcd30],
    [0x572499, 0xda86fe],
    [0x165381, 0x48bfea],
  ][i]
  ball(iris, ebony, 0, 0, 0, 0.074, 0.08, 0.028)
  ball(iris, mat(base, 0.04, 0.34), 0, 0, 0.013, 0.069, 0.076, 0.027)
  ball(iris, mat(shineCol, 0.03, 0.35), 0, -0.025, 0.027, 0.06, 0.048, 0.017)
  ball(iris, shine, -0.006 * s, 0.006, 0.026, 0.048, 0.064, 0.024)
  ball(iris, light, -0.024, 0.024, 0.052, 0.016, 0.016, 0.008)
  ball(iris, light, 0.026, -0.026, 0.046, 0.007, 0.007, 0.005)
  stripe(
    orb,
    s,
    [
      [-0.118, -0.019, 0.028, 0.001],
      [-0.083, 0.025, 0.055, 0.012],
      [0.045, 0.074, 0.042, 0.017],
      [0.141, 0.063, 0, 0.001],
    ],
    lip,
  )
  weld(orb, false)
  let brow = group(socket, 0, i === 1 ? 0.091 : 0.066, 0.044)
  brow.scale.y = i === 3 ? 1.03 : i === 2 ? 0.55 : 0.76
  stripe(
    brow,
    s,
    [
      [-0.125, -0.034, -0.026, 0.003],
      [-0.068, -0.02, 0, 0.039],
      [0.035, 0.031, -0.008, 0.051],
      [0.118, 0.049, -0.037, 0.041],
      [0.181, 0.075, -0.102, 0.002],
    ],
    i === 1 ? char : i === 2 ? char : soot,
  )
  if (i === 0 || i === 3)
    stripe(
      brow,
      s,
      [
        [-0.09, 0.007, -0.02, 0.012],
        [-0.021, 0.043, -0.009, 0.036],
        [0.061, 0.083, -0.037, 0.054],
        [0.18, 0.105, -0.139, 0.003],
      ],
      i === 0 ? cream : coffee,
    )
  coat(brow, 1700, 'brow')
  return { orb, brow }
}
// Guard hairs, clumps and colour breaks sit on top of a matte undercoat.
const rust = fur(0x873817),
  copper = fur(0xc0581b),
  amber = fur(0xed9f38),
  sable = fur(0x53221a),
  honey = fur(0xffce80)
const laces = mat(0xce3820, 0, 0.91, { map: fuzz, bumpMap: fuzz, bumpScale: 0.004 })
function mane(g) {
  // Two interleaved ruffs, with a darker mantle along the back.
  ball(g, sable, 0, -0.055, -0.248, 0.619, 0.625, 0.486)
  for (let layer = 0; layer < 2; layer++) {
    let count = layer ? 13 : 19
    for (let j = 0; j < count; j++) {
      let a = ((j + 0.37 * layer) * TAU) / count,
        x = sin(a),
        y = cos(a),
        r = layer ? 0.418 : 0.682
      let core = layer ? -0.765 : -0.608
      let m = (layer ? [rust, copper, rust, sable] : [sable, rust, copper, rust])[j % 4]
      sweep(
        g,
        m,
        [
          [x * 0.089, y * 0.12, -0.49, 0.089],
          [x * r * 0.33, y * r * 0.294, core, 0.113],
          [x * r * 0.712 + 0.05 * y, y * r * 0.62 - 0.061, core - 0.005, 0.128],
          [x * r * 0.923 + 0.094 * y, y * r * 0.899 - 0.109, core + 0.039, 0.069],
          [x * r + 0.218 * y, y * r - 0.219, core + 0.038, 0.002],
        ],
        0.89,
        13,
        9,
      )
    }
  }
  for (let level = 0; level < 2; level++)
    for (let j = 0; j < 33; j++) {
      let a = (TAU * (j + 0.45 * level)) / 33,
        x = sin(a),
        y = cos(a),
        back = level * 0.312
      let l = 0.741 + 0.112 * rnd() - 0.106 * y + 0.017 * cos(a * 8) + 0.022 * level
      let r = 0.086 + 0.04 * rnd() + level * 0.016
      let m = [sable, rust, copper, rust, amber][Math.floor((level ? 1 : 2.15) + rnd() * 2.83)]
      sweep(
        g,
        m,
        [
          [x * 0.314, y * 0.323, -0.086 - back, 0.098],
          [x * 0.456, y * 0.472, 0.028 - back, r * 1.44],
          [x * (l - 0.149), y * (l - 0.12) - 0.022, 0.005 - back, r],
          [x * (l - 0.056) + 0.061 * y, y * (l - 0.087) - 0.074, -0.083 - back, r * 0.59],
          [l * x + 0.119 * y, l * y - 0.102, -0.208 - back, 0.001],
        ],
        0.83,
        12,
        8,
      )
    }
  for (let s of [-1, 1]) {
    for (let j = 0; j < 9; j++) {
      let x = 0.212 + 0.026 * j
      stripe(
        g,
        s,
        [
          [x, 0.342 - 0.027 * j, 0.011, 0.092],
          [x + 0.12, 0.361 - 0.05 * j, 0.147, 0.074],
          [x + 0.143, 0.261 - 0.049 * j, 0.176, 0.045],
          [x + 0.24, 0.19 - 0.048 * j, 0.133, 0.001],
        ],
        j % 3 === 0 ? amber : copper,
      )
    }
    for (let j = 0; j < 5; j++)
      stripe(
        g,
        s,
        [
          [0.226, -0.086 - j * 0.038, 0.22, 0.097],
          [0.349, -0.138 - j * 0.036, 0.218, 0.071],
          [0.478 - j * 0.029, -0.17 - j * 0.071, 0.148, 0.001],
        ],
        j < 2 ? honey : cream,
      )
  }
  for (let j = -3; j < 4; j++) {
    let x = j * 0.079
    sweep(g, [copper, amber, rust][(j + 3) % 3], [
      [x + 0.048, 0.266, 0.185, 0.063],
      [x, 0.393, 0.181, 0.107],
      [x - 0.03, 0.505 - 0.06 * abs(j), 0.09, 0.092],
      [x + 0.093, 0.637 - 0.043 * abs(j), -0.022, 0.002],
    ])
  }
  for (let j = -5; j <= 5; j++) {
    let x = j * 0.036,
      r = abs(j) / 5
    sweep(g, r > 0.52 ? copper : honey, [
      [x, -0.227, 0.252, 0.08],
      [x, -0.356, 0.338, 0.077],
      [x * 1.39, -0.458 + 0.048 * r, 0.331, 0.044],
      [x * 1.24, -0.633 + 0.141 * r, 0.241, 0.001],
    ])
  }
}
function mantle(g) {
  ball(g, coffee, 0, 0.819, -0.203, 0.637, 0.596, 0.529)
  for (let j = -5; j <= 5; j++) {
    let x = j * 0.089,
      t = 1 - (0.276 * abs(j)) / 5
    sweep(
      g,
      j % 3 === 1 ? soot : coffee,
      [
        [x * 0.42, 1.168, -0.051, 0.183],
        [x * 0.76, 1.377 * t, -0.288, 0.174],
        [x * 0.884, 1.31 * t, -0.534, 0.156],
        [x, 1.097 * t, -0.684, 0.094],
        [x * 0.95, 0.789 * t, -0.783, 0.001],
      ],
      0.894,
      10,
      8,
    )
  }
  for (let j = 0; j < 29; j++) {
    let a = (TAU * j) / 29,
      x = sin(a),
      z = cos(a)
    let m = [coffee, soot, tan][j % 7 === 1 ? 2 : j % 2]
    sweep(
      g,
      m,
      [
        [x * 0.234, 1.13, z * 0.236 - 0.16, 0.156],
        [x * 0.461, 1.031, z * 0.399 - 0.165, 0.17],
        [x * 0.561, 0.839, z * 0.447 - 0.106, 0.144],
        [x * 0.603, 0.637, z * 0.488 - 0.117, 0.082],
        [x * 0.57, 0.429 + rnd() * 0.204, z * 0.49 - 0.16, 0.002],
      ],
      0.95,
      9,
      8,
    )
  }
  for (let j = -6; j <= 6; j++) {
    let x = j * 0.077
    sweep(
      g,
      j % 2 ? coffee : soot,
      [
        [x, 0.895, 0.128, 0.116],
        [x, 0.752, 0.335, 0.106],
        [x * 0.88, 0.602, 0.364, 0.088],
        [x * 0.81, 0.203 + abs(x) * 0.62, 0.343, 0.003],
      ],
      0.85,
      8,
    )
  }
}
// Folded, cambered feathers with a raised rachis, shoulder notches and a light tip.
const quill = mat(0x251926, 0, 0.84, { map: fuzz }),
  umber = mat(0x64341f, 0, 0.89, { map: fuzz }),
  bronze = mat(0xc98537, 0.08, 0.77, { map: fuzz }),
  pearl = mat(0xffedb2, 0.05, 0.69, { map: fuzz }),
  jade = mat(0x009679, 0.23, 0.49),
  bill = mat(0xffb51c, 0.15, 0.46),
  wingShadow = mat(0x142a2e, 0.04, 0.76, { map: fuzz })
function feather(parent, m, x, y, z, len, w, bend, tilt = 0) {
  let o = group(parent, x, y, z)
  loft(
    o,
    m,
    [
      [0, 0.066, 0.034],
      [0.17, 0.501, 0.066, 0, bend * 0.025],
      [0.35, 0.87, 0.078, 0.012, bend * 0.11],
      [0.64, 1, 0.059, 0.043, bend * 0.385],
      [0.795, 0.842, 0.038, 0.082, bend * 0.602],
      [0.81, 0.712, 0.036, 0.093, bend * 0.657],
      [0.82, 0.805, 0.035, 0.095, bend * 0.66],
      [0.94, 0.445, 0.019, 0.124, bend * 0.88],
      [1, 0.017, 0.007, 0.16, bend],
    ],
    0.891,
    10,
  )
  sweep(
    o,
    bronze,
    [
      [0, 0, 0.035, 0.031],
      [bend * 0.1, 0.35, 0.089, 0.023],
      [bend * 0.36, 0.64, 0.11, 0.018],
      [bend * 0.73, 0.858, 0.133, 0.004],
    ],
    1,
    7,
    5,
  )
  o.scale.set(w, len, Math.min(0.63, w * 4))
  o.rotation.z = tilt
  return o
}
function crest(face, k) {
  for (let s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      let t = i / 5
      stripe(
        face,
        s,
        [
          [0.202, 0.196 - t * 0.36, 0.17, 0.082],
          [0.338, 0.171 - t * 0.342, 0.159, 0.113],
          [0.471, 0.109 - t * 0.337, 0.079, 0.093],
          [0.572 - 0.109 * t, 0.081 - 0.421 * t, -0.145, 0.002],
        ],
        i < 2 ? honey : cream,
      )
    }
    stripe(
      face,
      s,
      [
        [0.047, 0.12, 0.412, 0.049],
        [0.173, 0.166, 0.379, 0.082],
        [0.374, 0.197, 0.244, 0.07],
        [0.534, 0.247, 0.03, 0.003],
      ],
      amber,
    )
  }
  for (let j = -5; j <= 5; j++) {
    let n = abs(j) / 5
    sweep(
      face,
      j % 2 ? amber : honey,
      [
        [j * 0.059, 0.259 - 0.067 * n, 0.168, 0.109],
        [j * 0.073, 0.394 - 0.134 * n, 0.08, 0.113],
        [j * 0.087, 0.483 - 0.175 * n, -0.124, 0.081],
        [j * 0.095, 0.64 - 0.311 * n, -0.463, 0.002],
      ],
      0.87,
      15,
      8,
    )
  }
  for (let j = 0; j < 23; j++) {
    let a = (TAU * j) / 23
    sweep(
      face,
      j % 4 ? honey : amber,
      [
        [0.307 * sin(a), -0.119, 0.249 * cos(a), 0.129],
        [0.392 * sin(a), -0.324, 0.297 * cos(a), 0.119],
        [0.35 * sin(a), -0.478, 0.279 * cos(a), 0.082],
        [0.384 * sin(a), -0.558 - 0.085 * cos(5 * a), 0.326 * cos(a), 0.003],
      ],
      0.94,
      12,
      8,
    )
  }
}
function beak(face, jaw) {
  loft(
    face,
    bill,
    [
      [-0.271, 0.011, 0.016, 0.657],
      [-0.203, 0.069, 0.086, 0.61],
      [-0.147, 0.15, 0.161, 0.514],
      [-0.127, 0.186, 0.208, 0.457],
      [-0.065, 0.179, 0.204, 0.439],
      [0.037, 0.115, 0.159, 0.4],
      [0.107, 0.054, 0.103, 0.365],
      [0.123, 0.017, 0.03, 0.35],
    ],
    0.75,
    32,
  )
  loft(
    jaw,
    bronze,
    [
      [-0.055, 0.049, 0.073, 0.077],
      [-0.022, 0.137, 0.136, 0.085],
      [0.051, 0.167, 0.169, 0.069],
      [0.077, 0.157, 0.155, 0.073],
    ],
    0.81,
  )
  ball(jaw, lip, 0, 0.068, 0.073, 0.171, 0.019, 0.174)
  for (let s of [-1, 1])
    ball(face, lip, 0.128 * s, -0.052, 0.539, 0.024, 0.013, 0.043).rotation.y = s * 0.58
}
// The two feather rows rotate independently along the wing's curved leading edge.
class Wing {
  constructor(root, s) {
    this.s = s
    this.fans = Array.from({ length: 13 }, (_, j) => {
      let u = j / 12,
        g = group(root)
      let l = 0.561 + 0.609 * sin(0.154 + u * 2.16)
      feather(g, j % 2 ? umber : quill, 0, 0, 0, l, 0.165, 0)
      feather(g, j % 3 === 1 ? bronze : umber, 0, -0.003, 0.071, 0.644 * l, 0.168, 0)
      feather(g, j % 3 ? jade : pearl, 0, -0.034, 0.118, 0.394 * l, 0.153, 0)
      weld(g)
      return g
    })
  }
  follow(frames, stretch, flap, fold, open) {
    let s = this.s
    for (let j = 0; j < this.fans.length; j++) {
      let u = j / 12,
        F = frames[Math.round((0.048 + u * 0.857) * slices)],
        o = this.fans[j]
      let tangent = F.axis.clone().normalize()
      let aim = V(
        s * (0.238 + 0.711 * u + 0.331 * flap),
        -0.971 + u * 0.124 + flap * 0.395,
        -0.621 - u * 0.885,
      )
      aim.lerp(V(s * 0.242, -0.77, -1.1), stretch).normalize()
      let z = V().crossVectors(tangent, aim).normalize().multiplyScalar(-s)
      let x = V().crossVectors(aim, z).normalize()
      o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, aim, z))
      o.position.copy(F.p)
      let middle = sin(PI * u)
      o.scale.set(
        1 + 0.98 * stretch - 0.95 * middle * open,
        (1 - 0.11 * stretch) * (1 - 0.7 * fold) * (1 - 0.66 * middle * open),
        1,
      )
    }
  }
}
function wingKnot(root, k, s) {
  const o = group(root)
  ball(o, wingShadow, 0, 0, 0, 0.354, 0.328, 0.327)
  for (let j = -3; j <= 3; j++) {
    let v = j * 0.318
    let a = group(o, s * 0.236 * cos(v), 0.256 * sin(v), 0.206)
    a.rotation.z = s * v
    a.rotation.x = -PI / 2
    a.rotation.y = s * 0.276
    feather(a, j % 2 ? bronze : umber, 0, 0, 0, 0.72 - 0.041 * abs(j), 0.165, s * 1.44)
    feather(a, j % 2 ? jade : wingShadow, -s * 0.028, 0.016, 0.025, 0.591, 0.154, s * 1.03)
  }
  for (let j = -1; j <= 1; j++) {
    ball(o, j === 0 ? jade : k.leather, j * 0.16, 0.017, 0.156, 0.168, 0.239, 0.249)
    hoop(o, gold, j * 0.164, 0.036, 0.328, 0.094, 0.012)
  }
  for (let j = 0; j < 4; j++)
    hoop(o, j % 2 ? gold : k.leather, 0, 0, -0.157 - j * 0.045, 0.256 - j * 0.021, 0.034)
  patch(o, k, 0, 0.012, 0.393, 0.088)
  return coat(o)
}
// Plaits and long ears use a parallel-transport frame along a curved spine.
// The meshes and the moving point of contact share a single end effector.
class Flex {
  constructor(parent, k, s) {
    let q = group(parent),
      rabbit = k.id === 2,
      h = 1.75
    this.id = k.id
    this.side = s
    if (k.id === 3) {
      // Split-hoof pistons telescope along a bowed spine.
      loft(
        q,
        k.pants,
        stations([
          [0, 0.098, 0.098],
          [1.75, 0.096, 0.096],
        ]),
        1,
        13,
      )
      for (let n = 0; n < 14; n++) {
        let y = (n + 0.5) / 8
        loft(
          q,
          k.leather,
          stations([
            [y - 0.05, 0.117, 0.117],
            [y - 0.029, 0.145, 0.145],
            [y + 0.05, 0.113, 0.113],
          ]),
          1,
          13,
        )
        hoop(q, n % 4 === 0 ? k.hem : iron, 0, y - 0.043, 0, 0.129, 0.011, 'y', 18)
      }
    } else if (k.id === 1) {
      const profile = stations([
        [0, 0.175, 0.154],
        [0.27, 0.211, 0.196],
        [0.68, 0.172, 0.181],
        [1.12, 0.124, 0.141],
        [1.47, 0.141, 0.151],
        [1.75, 0.16, 0.151],
      ])
      loft(q, umber, profile, 0.91, 16)
      // Share the wing's stations so the bindings can't cross the wing surface.
      for (let j = 0; j < 13; j++) {
        let y = 0.118 + (1.53 * j) / 12
        const wrap = profile
          .filter(([h]) => abs(h - y) < 0.045)
          .map(([h, x, z]) => [h, x + 0.013, z + 0.013])
        loft(q, j % 3 === 0 ? gold : k.leather, wrap, 0.91, 16)
      }
    } else if (rabbit) {
      loft(
        q,
        k.coat,
        stations([
          [0, 0.097, 0.071],
          [0.134, 0.126, 0.082],
          [0.349, 0.18, 0.083],
          [0.632, 0.196, 0.084],
          [0.943, 0.184, 0.076],
          [1.29, 0.142, 0.071],
          [1.55, 0.118, 0.071],
          [h, 0.103, 0.084],
        ]),
        0.87,
        24,
      )
      let blush = mat(0xe99792, 0, 0.92, { map: fuzz, bumpMap: fuzz, bumpScale: 0.005 })
      loft(
        q,
        blush,
        stations([
          [0.082, 0.014, 0.012, 0.069],
          [0.306, 0.092, 0.031, 0.07],
          [0.573, 0.137, 0.02, 0.075],
          [0.931, 0.136, 0.019, 0.065],
          [1.26, 0.091, 0.017, 0.065],
          [1.543, 0.029, 0.008, 0.068],
        ]),
        0.94,
        16,
      )
      for (let a of [-1, 1]) {
        stripe(
          q,
          a,
          [
            [0.061, 0.133, 0.058, 0.008],
            [0.131, 0.555, 0.07, 0.017],
            [0.122, 0.957, 0.059, 0.016],
            [0.05, 1.378, 0.052, 0.005],
          ],
          k.leather,
          95,
        )
      }
      if (s > 0) for (let j = 0; j < 2; j++) hoop(q, gold, 0.151, 0.42 + j * 0.1, 0.006, 0.069, 0.012)
      for (let j = 0; j < 4; j++)
        tube(q, j % 3 === 0 ? k.hem : k.leather, 0, 1.52 + j * 0.065, 0, 0.128 - j * 0.004, 0.068)
    } else {
      // Three interwoven locks, each with a ridge and a dark edge.
      for (let j = 0; j < 3; j++) {
        for (let a = 0; a < 3; a++) {
          let pts = []
          for (let n = 0; n <= 76; n++) {
            let t = n / 76,
              theta = TAU * (t * 2.85 + j / 3),
              taper = 1.16 - 0.41 * t
            let x = 0.085 * sin(theta),
              z = 0.046 * sin(2 * theta + 0.72)
            if (a) x += a === 1 ? -0.031 : 0.026
            pts.push([x * taper, t * h, (z + (a ? 0.051 : 0)) * taper, (a ? 0.026 : 0.079) * taper])
          }
          sweep(
            q,
            a === 1 ? amber : a === 2 ? copper : [rust, sable, copper][j],
            pts,
            1,
            144,
            a ? 6 : 10,
          )
        }
      }
      for (let y of [0.192, 0.256, 1.57, 1.65, 1.712]) {
        let r = y < 1 ? 0.191 : 0.147
        tube(q, y === 0.256 || y === 1.65 ? laces : gold, 0, y, 0, r, 0.075)
        for (let h of [-0.035, 0.035]) hoop(q, sable, 0, y + h, 0, r, 0.008, 'y')
      }
    }
    coat(q, rabbit ? 2205 : 500, 'ear')
    this.rig = q
    this.frames = makeFrames()
    this.sets = q.children.map((o) => {
      o.frustumCulled = false
      let a = o.geometry.attributes,
        normal = a.normal,
        position = a.position,
        base = position.array.slice(),
        ns = normal.array.slice(),
        ix = new Uint16Array(position.count)
      for (let i = 0; i < ix.length; i++) {
        let j = i * 3 + 1,
          f = clamp(base[j] / h) * slices
        ix[i] = Math.round(f)
        base[j] -= (ix[i] / slices) * h
      }
      return { position, normal, ix, base, ns }
    })
  }
  move(A, B, C, D, roll, attack) {
    const frames = this.frames
    this.open = wind(frames, this.id, this.side, A, B, C, D, roll, attack)
    for (let { position, normal, ix, base, ns } of this.sets) {
      let ps = position.array,
        nn = normal.array
      for (let j = 0; j < ix.length; j++) {
        let { p, t, x, z } = frames[ix[j]],
          r = j * 3,
          u = base[r],
          v = base[r + 1],
          w = base[r + 2]
        ps[r] = p.x + x.x * u + t.x * v + z.x * w
        ps[r + 1] = p.y + x.y * u + t.y * v + z.y * w
        ps[r + 2] = p.z + x.z * u + t.z * v + z.z * w
        u = ns[r]
        v = ns[r + 1]
        w = ns[r + 2]
        nn[r] = x.x * u + t.x * v + z.x * w
        nn[r + 1] = x.y * u + t.y * v + z.y * w
        nn[r + 2] = x.z * u + t.z * v + z.z * w
      }
      position.needsUpdate = true
      normal.needsUpdate = true
    }
    return frames.at(-1).axis.clone().normalize()
  }
}
function knot(root, k, s) {
  let g = group(root),
    hare = k.id === 2
  if (k.id === 1) return wingKnot(root, k, s)
  if (hare) {
    ball(g, k.coat, 0, 0, 0.009, 0.189, 0.191, 0.208)
    for (let j = -1; j < 2; j++) {
      ball(g, snow, j * 0.109, 0.051, 0.12, 0.098, 0.151, 0.128)
      ball(g, pink, j * 0.11, 0.078, 0.241, 0.047, 0.058, 0.021)
    }
    ball(g, pink, 0, -0.062, 0.206, 0.113, 0.066, 0.041)
    for (let j = 0; j < 4; j++)
      hoop(g, j === 0 ? k.hem : k.leather, 0, 0, -0.134 + 0.033 * j, 0.153 + 0.011 * j, 0.025)
  } else {
    ball(g, rust, 0, 0, 0.022, 0.239, 0.238, 0.266)
    for (let j = 0; j < 10; j++) {
      let a = (TAU * j) / 10
      let pts = []
      for (let h = 0; h <= 8; h++) {
        let t = h / 8,
          theta = a + 1.24 * t,
          r = 0.114 + 0.125 * sin(PI * t)
        pts.push([r * sin(theta), r * cos(theta), -0.172 + 0.44 * t, 0.034 + 0.041 * sin(PI * t)])
      }
      sweep(g, [copper, rust, amber, copper, sable][j % 5], pts, 0.88, 21, 8)
    }
    for (let j = 0; j < 5; j++)
      hoop(g, j % 4 === 0 ? gold : laces, 0, 0, -0.203 + 0.022 * j, 0.189 + 0.014 * j, 0.022)
    ball(g, sable, 0, 0, 0.262, 0.102, 0.103, 0.038)
    patch(g, k, 0, 0, 0.293, 0.073)
  }
  return coat(g, hare ? 4300 : 3100, 'tip')
}
function paw(root, k, s) {
  let g = group(root),
    eagle = k.id === 1,
    bull = k.id === 3
  let m = eagle ? k.ink : k.body,
    r = eagle ? 1.126 : bull ? 1.25 : k.id === 2 ? 0.681 : 0.841
  if (bull) {
    // A split hoof, ribbed cuff and heel padding.
    for (let a of [-1, 1]) {
      loft(
        g,
        hoof,
        [
          [-0.187, 0.085, 0.138, 0.034, 0.102 * a],
          [-0.133, 0.095, 0.212, 0.023, 0.1 * a],
          [0.109, 0.096, 0.23, 0.044, 0.1 * a],
          [0.19, 0.082, 0.194, 0.065, 0.092 * a],
          [0.208, 0.041, 0.117, 0.052, 0.079 * a],
        ],
        0.51,
      )
    }
    ball(g, k.leather, 0, 0, -0.198, 0.222, 0.222, 0.112)
    tube(g, k.leather, 0, 0, -0.157, 0.229, 0.201, 'z', 0.215)
    for (let j of [-0.237, -0.081]) hoop(g, k.hem, 0, 0, j, 0.225, 0.012)
    for (let n = -2; n <= 2; n++) ball(g, gold, n * 0.084, 0.229 - 0.019 * n * n, -0.161, 0.018)
  } else {
    ball(g, m, 0, 0, 0.011, 0.208, 0.193, 0.163)
    let pads = eagle ? pawDark : tan
    ball(g, pads, 0, -0.019, 0.168, 0.139, 0.094, 0.037)
    for (let j = 0; j < 4; j++) {
      let a = (j - 1.5) * 0.605,
        x = sin(a) * 0.179,
        y = cos(a) * 0.222
      ball(g, m, x, y, 0.075, 0.084, eagle ? 0.131 : 0.099, 0.096).rotation.z = -a * 0.61
      ball(g, pads, x, y, 0.173, 0.047, eagle ? 0.079 : 0.056, 0.026).rotation.z = -a * 0.61
      if (eagle || !k.id)
        ball(g, ivory, x * 1.238, y * 1.44, 0.08, 0.023, 0.049, 0.023).rotation.z = -a * 0.9
    }
    ball(g, m, -s * 0.193, -0.053, 0.04, 0.101, 0.113, 0.091)
    ball(g, k.leather, 0, 0, -0.193, 0.18, 0.18, 0.112)
    tube(g, k.leather, 0, 0, -0.15, 0.186, 0.183, 'z', 0.162)
    for (let j of [-0.221, -0.172, -0.123, -0.074])
      hoop(g, j === -0.221 || j === -0.074 ? k.hem : fabric, 0, 0, j, 0.178, 0.015)
  }
  coat(g, 3500, 'pad')
  g.scale.setScalar(r)
  return g
}
const hoof = mat(0x251c20, 0, 0.797, { map: fuzz, bumpMap: fuzz, bumpScale: 0.005 }),
  pawDark = mat(0x865144, 0, 0.89, { map: fuzz })

function pattern(fn) {
  let m = fur(0xffffff, {
    map: tex(768, 384, (c, w, h) => {
      let a = c.createImageData(w, h)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let j = (y * w + x) * 4,
            v = fn(x / w, 1 - y / h),
            s = 0.74 + 0.253 * rnd()
          a.data[j] = (v >> 16) * s
          a.data[j + 1] = ((v >> 8) & 255) * s
          a.data[j + 2] = (v & 255) * s
          a.data[j + 3] = 255
        }
      c.putImageData(a, 0, 0)
    }),
  })
  m.userData.pattern = fn
  return m
}
function head(root, k) {
  let i = k.id,
    h = group(root),
    face = group(h),
    coatM = k.coat,
    w = [0.474, 0.456, 0.409, 0.505][i],
    d = [0.393, 0.429, 0.367, 0.407][i],
    t = [0.455, 0.454, 0.448, 0.492][i]
  ball(face, coatM, 0, 0, 0, w, t, d)
  if (i === 0) {
    mane(face)
    ball(face, coatM, 0, -0.018, 0.342, 0.121, 0.19, 0.119)
  } else if (i === 1) {
    crest(face, k)
  } else if (i === 2) {
    for (let s of [-1, 1]) {
      for (let a of [0, 1, 2])
        stripe(
          face,
          s,
          [
            [0.185, -0.128, 0.135, 0.1],
            [0.306, -0.133 - 0.063 * a, 0.12, 0.096],
            [0.482 - 0.026 * a, -0.102 - 0.124 * a, 0.053, 0.001],
          ],
          a % 2 ? cream : snow,
        )
      ball(face, fur(0xffbfbd), s * 0.26, -0.106, 0.268, 0.065, 0.031, 0.019).rotation.y = s * 0.65
    }
    for (let j = 0; j < 4; j++)
      stripe(
        face,
        1,
        [
          [-0.17 + j * 0.088, 0.324, 0.152, 0.089],
          [-0.14 + j * 0.083, 0.419, 0.102, 0.077],
          [-0.005 + j * 0.074, 0.539 - j * 0.013, 0.057, 0.002],
        ],
        j === 3 ? grey : snow,
      )
  } else {
    for (let s of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        stripe(
          face,
          s,
          [
            [0.226, 0.162 - j * 0.187, 0.095, 0.158],
            [0.409, 0.115 - j * 0.151, 0.038, 0.147],
            [0.466, 0.002 - j * 0.169, 0.006, 0.077],
            [0.414, -0.16 - j * 0.141, -0.032, 0.001],
          ],
          coffee,
        )
      stripe(
        face,
        s,
        [
          [0.33, 0.244, 0.031, 0.169],
          [0.524, 0.271, 0, 0.141],
          [0.704, 0.378, -0.009, 0.108],
          [0.782, 0.517, 0.012, 0.066],
          [0.814, 0.696, 0.091, 0.001],
        ],
        tooth,
      )
      let ring = hoop(face, gold, 0.587 * s, 0.298, 0, 0.123, 0.021, 'x')
      ring.rotation.y = 0.4 * s
    }
    for (let j = -3; j <= 3; j++) {
      let x = j * 0.09
      stripe(
        face,
        1,
        [
          [x, 0.324, 0.112, 0.13],
          [x - 0.029, 0.459 - abs(x) * 0.34, 0.135, 0.102],
          [x - 0.077, 0.513 - abs(x) * 0.21, 0.214, 0.076],
          [x - 0.125, 0.431 - abs(x) * 0.24, 0.351, 0.001],
        ],
        j === 0 ? tan : coffee,
      )
    }
    stripe(
      face,
      1,
      [
        [0, 0.341, 0.166, 0.119],
        [0, 0.292, 0.287, 0.11],
        [0, 0.138, 0.373, 0.067],
        [0, -0.126, 0.396, 0.041],
      ],
      tan,
    )
  }
  const z = [0.428, 0.418, 0.361, 0.461][i]
  let mouth = group(face, 0, -0.196, z)
  let jaw = group(h, 0, -0.213, z - 0.049)
  if (i === 1) beak(face, jaw)
  else {
    ball(mouth, lip, 0, -0.037, -0.02, i === 3 ? 0.289 : i === 2 ? 0.124 : 0.163, 0.075, 0.096)
    ball(
      jaw,
      i === 3 ? tan : cream,
      0,
      -0.065,
      -0.01,
      i === 3 ? 0.28 : i === 2 ? 0.16 : 0.208,
      0.101,
      0.151,
    )
    ball(jaw, gum, 0, -0.01, 0.01, 0.149, 0.043, 0.12)
    if (i === 3) {
      ball(mouth, tan, 0, 0.012, -0.026, 0.319, 0.18, 0.19)
      for (let s of [-1, 1]) {
        ball(mouth, skin, s * 0.137, 0.049, 0.142, 0.07, 0.052, 0.031).rotation.z = s * 0.4
        ball(mouth, lip, s * 0.14, 0.049, 0.156, 0.048, 0.033, 0.021)
      }
      hoop(mouth, gold, 0, -0.018, 0.167, 0.093, 0.02)
    } else {
      let mz = [0.063, 0.049, 0.051][i],
        size = [1, 0.9, 0.74][i]
      for (let s of [-1, 1]) {
        ball(
          mouth,
          i === 1 ? snow : cream,
          s * 0.109 * size,
          0.055,
          0.006,
          0.152 * size,
          0.114 * size,
          0.126 * size,
        )
        if (i === 0) {
          sweep(mouth, tooth, [
            [s * 0.158, -0.015, 0.06, 0.027],
            [s * 0.159, -0.057, 0.071, 0.023],
            [s * 0.144, -0.1, 0.072, 0.002],
          ])
          for (let a = 0; a < 3; a++) {
            let x = 0.132 + 0.024 * a,
              y = 0.069 - 0.022 * a
            ball(mouth, coffee, s * x, y, 0.128 - 0.005 * a, 0.007)
            stripe(
              mouth,
              s,
              [
                [x, y, 0.127 - 0.005 * a, 0.0038],
                [0.334, y + 0.027 - 0.025 * a, 0.13, 0.0027],
                [0.531 - 0.018 * a, y + 0.015 - a * 0.05, 0.131, 0.0006],
              ],
              ivory,
            )
          }
        }
      }
      if (i === 2)
        for (let s of [-1, 1]) ball(mouth, tooth, s * 0.033, -0.033, 0.07, 0.036, 0.064, 0.032)
      let nose = group(mouth, 0, 0.108, 0.099)
      nose.scale.setScalar(i === 2 ? 0.61 : size)
      loft(
        nose,
        i === 2 ? pink : skin,
        [
          [-0.068, 0.02, 0.032],
          [-0.049, 0.058, 0.042],
          [-0.002, 0.104, 0.064],
          [0.023, 0.107, 0.061],
          [0.044, 0.072, 0.04],
          [0.048, 0.035, 0.029],
        ],
        0.8,
      )
      if (i !== 2) for (let s of [-1, 1]) ball(nose, lip, s * 0.057, -0.012, 0.048, 0.021, 0.011, 0.01)
      link(mouth, lip, V(0, 0.092, 0.117), V(0, -0.032, 0.105), 0.008)
    }
  }
  coat(face, i === 0 ? 2670 : 5920, 'face')
  coat(jaw, 2100)
  let eyes = [-1, 1].map((s) => eyePart(h, k, s)),
    ear = [-1, 1].map((s) => ears(h, k, s))
  return { h, eyes, ear, jaw }
}
function piping(g, m, y, w, d, r = 0.01, z = 0) {
  let v = []
  for (let i = 0; i < 48; i++) {
    let a = (i * TAU) / 48
    v.push(V(w * sin(a), y, z + d * cos(a)))
  }
  mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(v, true), 48, r, 6, true), m)
}
const fabric = mat(0xf3e9d8, 0.06, 0.56, { bumpMap: fuzz, bumpScale: 0.002 })
function patch(p, k, x, y, z, r) {
  let o = group(p, x, y, z)
  o.scale.setScalar(r)
  ball(o, k.pants, 0, 0, 0, 1, 1, 0.22)
  hoop(o, k.hem, 0, 0, 0.082, 0.937, 0.045)
  ball(o, k.hem, 0, -0.185, 0.19, 0.515, 0.364, 0.069)
  for (let i = 0; i < 4; i++) {
    let a = (i - 1.5) * 0.53
    ball(o, k.hem, sin(a) * 0.79, cos(a) * 0.98 - 0.454, 0.175, 0.143, 0.213, 0.076).rotation.z = -a
  }
}
function shoe(root, k, s) {
  let g = group(root)
  loft(
    g,
    rubber,
    [
      [0.008, 0.139, 0.26, 0.089],
      [0.028, 0.167, 0.298, 0.093],
      [0.092, 0.17, 0.302, 0.096],
    ],
    0.61,
  )
  loft(
    g,
    fabric,
    [
      [0.058, 0.173, 0.309, 0.093],
      [0.105, 0.174, 0.31, 0.093],
      [0.138, 0.167, 0.297, 0.089],
    ],
    0.61,
  )
  loft(
    g,
    k.pants,
    [
      [0.119, 0.168, 0.294, 0.087],
      [0.174, 0.172, 0.294, 0.087],
      [0.229, 0.151, 0.254, 0.075],
      [0.24, 0.141, 0.209, 0.031],
      [0.309, 0.141, 0.162],
      [0.437, 0.132, 0.143],
      [0.468, 0.127, 0.14],
    ],
    0.72,
  )
  loft(
    g,
    k.leather,
    [
      [0.107, 0.159, 0.108, 0.296],
      [0.16, 0.164, 0.111, 0.291],
      [0.212, 0.131, 0.096, 0.282],
      [0.219, 0.074, 0.068, 0.266],
    ],
    0.67,
  )
  for (let i = 0; i < 3; i++)
    for (let j of [-1, 1]) {
      let y = 0.238 + i * 0.049,
        z = 0.259 - 0.045 * i
      link(
        g,
        fabric,
        V(-0.076, y - j * 0.021, z + 0.027 * j),
        V(0.076, y + j * 0.021, z - 0.027 * j),
        0.01,
        0.01,
        7,
      )
    }
  piping(g, k.hem, 0.402, 0.139, 0.149, 0.02)
  for (let j = 0; j < 3; j++)
    stripe(
      g,
      s,
      [
        [0.149, 0.144, 0.177 - j * 0.057, 0.009],
        [0.173, 0.196, 0.111 - j * 0.051, 0.017],
        [0.134, 0.288, 0.06 - j * 0.049, 0.003],
      ],
      k.hem,
    )
  coat(g)
  // Keep the outsole rigid while bending the very top of the boot. Welded
  // seams, laces and trim all sample the same smooth ankle weights.
  g.collar = []
  for (let o of g.children) {
    let { position, normal } = o.geometry.attributes
    const verts = []
    for (let i = 0; i < position.count; i++) {
      let y = position.getY(i)
      if (y > 0.247)
        verts.push({
          i,
          p: V()
            .fromBufferAttribute(position, i)
            .sub(V(0, 0.315, 0)),
          n: V().fromBufferAttribute(normal, i),
          weight: smooth((y - 0.247) / 0.14),
        })
    }
    if (verts.length) g.collar.push({ position, normal, verts })
  }
  return g
}
function rollAnkle(boot, axis) {
  const dir = axis.clone().applyQuaternion(boot.quaternion.clone().invert())
  const q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)
  const joint = new T.Quaternion(),
    v = V()
  const limit = min(0.91, 0.829 / max(q.angleTo(joint), 0.0001))
  for (let { position, normal, verts } of boot.collar) {
    let last = -1
    for (let k of verts) {
      if (k.weight !== last) {
        joint.identity().slerp(q, k.weight * limit)
        last = k.weight
      }
      v.copy(k.p).applyQuaternion(joint)
      position.setXYZ(k.i, v.x, v.y + 0.315, v.z)
      v.copy(k.n).applyQuaternion(joint)
      normal.setXYZ(k.i, v.x, v.y, v.z)
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}
function limb(parent, k, s, id) {
  let g = group(parent),
    { pants, hem, leather, body: m } = k
  const r = (1 + (k.width - 1) * 0.87) * (id < 2 ? [1.08, 0.933, 0.731, 1.128][k.id] : 1)
  if (id === 0) {
    // upper arm
    loft(
      g,
      m,
      [
        [-0.231, 0.049, 0.053],
        [-0.123, 0.18, 0.187],
        [0.036, 0.246, 0.24],
        [0.194, 0.239, 0.233],
        [0.317, 0.201, 0.208],
        [0.52, 0.194, 0.211],
        [0.714, 0.172, 0.179],
        [0.954, 0.129, 0.131],
        [1.11, 0.076, 0.08],
      ],
      0.94,
    )
    if (k.id === 2 || k.id === 3) {
      tube(g, pants, 0, 0.486, 0, 0.203, 0.17, 'y', 0.214)
      for (let y of [0.419, 0.538]) tube(g, hem, 0, y, 0, 0.218, 0.034)
    }
  } else if (id === 1) {
    loft(
      g,
      m,
      [
        [-0.176, 0.061, 0.063],
        [-0.057, 0.153, 0.146],
        [0.163, 0.181, 0.179],
        [0.43, 0.153, 0.15],
        [0.723, 0.119, 0.115],
        [0.887, 0.082, 0.08],
        [1, 0.031, 0.03],
      ],
      1,
    )
    // A tapered wrap slides beneath the glove. The distal end stays inside
    // its padded cuff for the entire range of motion, including tight guards.
    loft(
      g,
      fabric,
      [
        [0.36, 0.158, 0.158],
        [0.384, 0.17, 0.17],
        [0.454, 0.165, 0.165],
        [0.647, 0.154, 0.154],
        [0.75, 0.136, 0.136],
        [0.81, 0.115, 0.115],
        [0.917, 0.075, 0.075],
        [1, 0.042, 0.042],
      ],
      1,
      22,
    )
    for (let n = 0; n < 4; n++) {
      let h = 0.392 + n * 0.091,
        r = 0.179 - 0.009 * n
      loft(
        g,
        n === 1 ? k.hem : fabric,
        [
          [h - 0.047, r - 0.012, r - 0.012],
          [h - 0.033, r, r],
          [h + 0.038, r - 0.004, r - 0.004],
          [h + 0.052, r - 0.013, r - 0.013],
        ],
        1,
        22,
        (v, a) => {
          v[1] += (n % 2 ? 0.019 : -0.019) * sin(a)
        },
      )
    }
  } else if (id === 2) {
    ball(g, m, 0, 0.748, 0, 0.179, 0.404, 0.176)
    // satin short leg with contrasting split panel
    loft(
      g,
      pants,
      [
        [-0.166, 0.191, 0.204],
        [0.143, 0.232, 0.252],
        [0.54, 0.235, 0.237],
        [0.663, 0.218, 0.218],
      ],
      0.85,
    )
    loft(
      g,
      leather,
      [
        [0.502, 0.234, 0.239],
        [0.525, 0.257, 0.257],
        [0.64, 0.258, 0.258],
        [0.671, 0.251, 0.251],
      ],
      0.92,
    )
    loft(
      g,
      hem,
      [
        [0.633, 0.253, 0.253],
        [0.651, 0.261, 0.261],
        [0.684, 0.257, 0.256],
        [0.702, 0.242, 0.241],
        [0.707, 0.193, 0.195],
        [0.669, 0.177, 0.177],
      ],
      0.92,
    )
    for (let j = 0; j < 2; j++)
      stripe(
        g,
        s,
        [
          [0.228, 0.054, -0.016 + j * 0.052, 0.014],
          [0.249, 0.37, -0.034 + j * 0.047, 0.017],
          [0.261, 0.616, -0.029 + j * 0.051, 0.016],
        ],
        j ? hem : leather,
      )
  } else {
    loft(
      g,
      m,
      [
        [-0.1, 0.102, 0.12],
        [0.033, 0.173, 0.169],
        [0.247, 0.163, 0.184],
        [0.42, 0.13, 0.142],
        [0.746, 0.092, 0.097],
        [0.958, 0.056, 0.05],
      ],
      1,
    )
    loft(
      g,
      fabric,
      [
        [0.43, 0.151, 0.151],
        [0.521, 0.151, 0.151],
        [0.7, 0.121, 0.121],
        [0.84, 0.098, 0.1],
        [1, 0.062, 0.066],
      ],
      1,
      20,
    )
    loft(
      g,
      leather,
      [
        [0.431, 0.144, 0.144],
        [0.442, 0.164, 0.164],
        [0.492, 0.162, 0.162],
        [0.514, 0.15, 0.15],
      ],
      1,
      20,
    )
  }
  coat(g, id < 2 ? 3250 : 1544, [k.id > 1 ? 'upper' : 'fur', 'sleeve', 'leg', 'shin'][id])
  g.scale.x = g.scale.z = r
  return g
}
function trunk(root, k) {
  let g = group(root),
    p = group(g),
    lion = k.id === 0,
    eagle = k.id === 1,
    hare = k.id === 2
  let m = k.body,
    w = eagle ? 0.358 : hare ? 0.327 : 0.371,
    z = eagle ? 0.264 : 0.269
  // neck, rib cage, abdominal plane, scapulae, and collar
  let skinMat = lion
    ? pattern((u, v) =>
        min(u, 1 - u) * TAU < 0.748 + 0.189 * sin(7 * v) + 0.032 * cos(57 * v) ? 0xfad285 : 0xd78930,
      )
    : k.body
  let belly = 0
  loft(
    p,
    skinMat,
    [
      [-0.146, w * 0.78, z * 0.85],
      [0.119, w * (eagle ? 0.893 : 0.949), z * (eagle ? 0.853 : 0.958)],
      [0.295, w + 0.01, z + 0.012, belly * 0.6],
      [0.424, w + 0.034, z + 0.021, belly],
      [0.58, 0.476, z + 0.042, belly],
      [0.682, 0.531, 0.36 + belly],
      [0.796, 0.551, 0.403 + belly * 0.4],
      [0.921, 0.561, 0.358],
      [1.01, 0.469, 0.283],
      [1.103, 0.279, 0.199],
      [1.173, 0.189, 0.162],
    ],
    0.91,
    56,
    (v, a, j) => {
      if (j > 3 && j < 9 && cos(a) > 0.1)
        v[2] += pow(cos(a), 2) * (0.014 - 0.058 * Math.exp(-380 * v[0] ** 2)) * (j > 4 ? 0.96 : 0.24)
      if (j === 4 || j === 5) v[1] += 0.048 * abs(sin(a * 2))
    },
  )
  if (hare) {
    for (let y of [0.239, 0.304])
      piping(p, k.leather, y, y > 0.28 ? 0.329 : 0.324, y > 0.28 ? 0.279 : 0.269, 0.021)
    loft(
      p,
      k.leather,
      [
        [0.863, 0.589, 0.42],
        [0.993, 0.531, 0.354],
        [1.115, 0.36, 0.242],
      ],
      0.99,
    )
    patch(p, k, 0, 0.92, 0.416, 0.095)
  }
  tube(p, m, 0, 1.145, 0, 0.224, 0.349)
  if (eagle || k.id === 3) {
    piping(p, eagle ? k.leather : k.pants, 1.102, 0.319, 0.222, 0.044)
    piping(p, k.hem, 1.096, 0.342, 0.256, 0.013)
    if (!eagle) patch(p, k, 0, 1.013, 0.302, 0.089)
  }
  if (k.id === 3) mantle(p)
  if (eagle) {
    patch(p, k, 0, 0.832, 0.397, 0.163)
    for (let j = -4; j <= 4; j++) {
      feather(
        p,
        j % 2 ? bronze : umber,
        j * 0.091,
        0.921,
        0.394 - 0.026 * abs(j),
        0.52 - 0.029 * abs(j),
        0.105,
        -j * 0.117,
        PI - j * 0.098,
      ).rotation.x = -0.263
    }
  }
  coat(g, k.id === 3 ? 2850 : 3975)
  g.scale.x = k.width
  g.scale.z = k.width
  return g
}
function belt(root, k) {
  let g = group(root),
    w = 0.414,
    z = 0.294
  loft(
    g,
    k.pants,
    [
      [-0.241, 0.189, 0.179],
      [-0.163, w * 0.872, z * 0.964],
      [-0.064, w, z],
      [0.074, w, z * 0.981],
      [0.191, w * 0.96, z * 0.981],
    ],
    0.837,
  )
  for (let j = 0; j < 6; j++) piping(g, k.leather, 0.049 + j * 0.025, w + 0.017, z + 0.013, 0.019)
  for (let y of [0.027, 0.194]) piping(g, k.hem, y, w + 0.017, z + 0.013, 0.014)
  patch(g, k, 0, 0.11, z + 0.051, 0.105)
  coat(g)
  g.scale.x = k.width
  g.scale.z = k.width
  return g
}
function tail(root, k) {
  let parts = [],
    parent = group(root)
  if (k.id === 1) {
    for (let j = -4; j <= 4; j++) {
      let f = feather(
        parent,
        j % 2 ? umber : bronze,
        j * 0.042,
        0.115,
        0.024,
        0.956 - 0.059 * abs(j),
        0.111,
        j * 0.295,
      )
      f.rotation.order = 'XYZ'
      f.rotation.z = -0.124 * j
      f.rotation.x = -2.16
    }
    weld(parent)
  } else if (k.id === 2) {
    ball(parent, k.coat, 0, 0, 0, 0.149, k.id === 1 ? 0.143 : 0.171, 0.16)
    coat(parent, 3200)
  } else
    for (let n = 0; n < 13; n++) {
      let segment = group(parts.at(-1) || parent, 0, 0, n ? -0.115 : 0)
      let r = k.id === 0 ? 0.076 - 0.002 * n : 0.036
      let m = k.id === 0 ? (n > 10 ? sable : k.coat) : coffee
      let shaft = group(segment)
      tube(shaft, m, 0, 0, -0.059, r, 0.121, 'z', r, 10)
      ball(shaft, m, 0, 0, -0.11, r, r, r)
      if (n === 12) ball(shaft, k.id === 0 ? rust : coffee, 0, 0, -0.137, 0.102, 0.115, 0.23)
      coat(shaft)
      parts.push(segment)
    }
  return { parent, parts }
}
const shade = tex(128, 128, (c) => {
  let a = c.createRadialGradient(64, 64, 3, 64, 64, 64)
  a.addColorStop(0, '#ffffffff')
  a.addColorStop(0.4, '#ffffff82')
  a.addColorStop(1, '#ffffff00')
  c.fillStyle = a
  c.fillRect(0, 0, 128, 128)
})
function shadow(root, w, d, a) {
  let p = plane(
    root,
    flat(0x040418, 1, { map: shade, transparent: true, depthWrite: false, opacity: a }),
    0,
    0.019,
    0,
    w,
    d,
  )
  p.rotation.x = -PI / 2
  return p
}
export function createFighter(id) {
  let cfg = roster[id]
  let k = {
    ...cfg,
    coat: fur(id === 1 ? 0xfff1da : cfg.fur),
    ink: fur(0x17191f),
    body: fur(cfg.fur),
    leather: mat(cfg.glove, 0, 0.84, { map: fuzz, bumpMap: fuzz, bumpScale: 0.0049 }),
    hem: mat(cfg.trim, 0.46, 0.46),
    pants: mat(cfg.kit, 0, 0.91, { map: fuzz, bumpMap: fuzz, bumpScale: 0.006 }),
  }
  let root = group(scene),
    body = group(root),
    face = head(body, k),
    rib = trunk(body, k),
    hips = belt(root, k),
    train = tail(root, k),
    floor = shadow(root, 2.36, 1.82, 0.63)
  let parts = [-1, 1].map((s) => {
    let fist = id === 1 ? group(root) : paw(root, k, s),
      spark = glow(root, 0, 0.035, -0.024, 1.32, 1.12, cfg.color)
    let flex = id !== 3 ? new Flex(root, k, s) : null
    return {
      s,
      fist,
      spark,
      flex,
      wing: id === 1 ? new Wing(root, s) : null,
      piston: id === 3 ? new Flex(root, k, s) : null,
      knot: flex ? knot(root, k, s) : null,
      boot: shoe(root, k, s),
      shade: shadow(root, 0.962, 1.071, 0.86),
      bones: [0, 1, 2, 3].map((j) => (id === 1 && j < 2 ? group(root) : limb(root, k, s, j))),
    }
  })
  root.scale.setScalar(k.height)
  return { root, k, body, face, rib, hips, train, parts, floor }
}
const Y = V(0, 1, 0),
  Z = V(0, 0, 1)
function bone(o, a, b, hint) {
  let d = V().subVectors(b, a)
  o.scale.y = max(0.001, d.length())
  d.normalize()
  o.position.copy(a)
  if (d.lengthSq() < 0.5) d.copy(Y)
  let right = V().crossVectors(d, hint)
  if (right.lengthSq() < 0.00001) right.crossVectors(d, Y)
  right.normalize()
  o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, d, V().crossVectors(right, d)))
}
function bend(a, b, hint, length) {
  let dir = b.clone().sub(a),
    l = dir.length()
  dir.normalize()
  return a
    .clone()
    .lerp(b, 0.5)
    .addScaledVector(
      hint.addScaledVector(dir, -hint.dot(dir)).normalize(),
      sqrt(max(0.002, length * length - l * l * 0.25)),
    )
}
export function pose(f, t, show = false) {
  let { root, body, k, rib, face, hips, train, parts, floor } = f.model,
    i = k.id,
    scale = k.height,
    w = k.width
  // Relaxed motion comes through the hips, then the shoulders, then each glove.
  let phase = f.step || 0,
    walk = f.walk || 0,
    hurt = f.hurt || 0,
    drop = f.fall || 0,
    block = f.guard || 0,
    dash = f.dash || 0,
    stride = f.strafe || 0,
    a = f.attack
  let freq = TAU * k.beat,
    beat = t * freq + i * 3.1,
    breath = sin(t * 3.1 + i),
    pulse = sin(beat),
    lightFoot = i === 2 ? 1.52 : i === 3 ? 0.6 : 1
  let hit = 0,
    coil = 0,
    through = 0,
    drive = 0,
    sign = a?.side || 0,
    hook = 0,
    rise = 0,
    superMove = a?.super || false,
    ready = a?.heavy
  if (a) {
    let u = clamp(a.timer / a.duration)
    if (a.phase === 'load') coil = smooth(u)
    else if (a.phase === 'out') {
      coil = 1 - smooth(u * 1.61)
      hit = smooth(u)
      drive = 1 - (1 - u) ** 2
      through = sin(PI * u)
    } else {
      hit = rewind(u, a.connected)
      drive = 1 - smooth((u - 0.19) / 0.81)
      through = sin(PI * u) * (a.connected ? -0.11 : 0.24)
    }
    hook = a.kind === 'hook' ? 1 : 0
    rise = a.kind === 'upper' ? 1 : 0
  }
  let victory = f.win || 0
  let air = (f.air || 0) / scale,
    leap = clamp(air / 1.6),
    thrust = (f.airFront || 0) * leap + (f.dashFront || 0) * dash
  let bank = (f.airSide || 0) * leap + f.dashSide * dash
  let landing = sin((PI * (f.land || 0)) / 0.131)
  let progress = a ? clamp(a.timer / a.duration) : 0
  let follow = a?.phase === 'out' ? smooth(progress / 0.32) : hit
  let rest =
    (1 - victory) *
    (1 - drop) *
    (1 - block) *
    (1 - dash) *
    (1 - clamp(hurt)) *
    (show ? 1 : smooth((f.attackAge - 0.26) / 0.45)) *
    (1 - 0.73 * walk)
  let beat2 = TAU * t * [0.42, 0.303, 0.625, 0.288][i] + i * 0.72
  let slip =
    rest * (show ? 1.14 : 0.74) * sin(beat2) * (0.35 + 0.65 * pow(0.5 + 0.5 * cos(0.55 * beat2), 2))
  let probe = rest * pow(0.5 + 0.5 * cos(beat2 + 1.72), 10) * (show ? 1 : 0.56)
  let guardHit = f.guardKick || 0,
    up = hurt * (f.hitLift || 0),
    bolt = ready ? 1 : 0
  let rock = sin(beat * 0.5) * lightFoot,
    lean = f.hitSide || 1,
    duck =
      block * 0.153 +
      dash * (i === 2 ? 0.342 : 0.27) +
      coil * (rise ? 0.258 : 0.081 + bolt * 0.073) +
      0.081 * guardHit +
      0.069 * slip * slip
  let yaw =
    -0.332 * (1 - drive) +
    0.157 * rock +
    0.19 * slip -
    0.118 * probe +
    sign * (coil * (0.282 + 0.19 * bolt) - drive * (0.848 + bolt * 0.137 + hook * 0.31)) +
    hurt * lean * 0.394
  let jump =
    lightFoot * (0.022 + 0.03 * pulse + 0.014 * breath) +
    walk * 0.052 * sin(2 * phase) +
    rise * 0.167 * hit +
    0.115 * up
  let y = 1.17 + 0.093 * victory + jump - duck - 0.074 * hurt - 0.055 * hit
  let shift =
    0.057 * rock +
    0.063 * walk * sin(phase) -
    0.111 * stride -
    0.113 * coil * sign +
    drive * sign * 0.131 -
    dash * f.dashSide * 0.215 +
    0.098 * slip -
    0.126 * hurt * lean
  let ram = i === 3 && (a?.heavy || a?.super) ? 1 : 0
  if (i === 0) {
    yaw *= 0.548
    y += 0.064 + 0.041 * rock
    shift += 0.131 * slip + 0.113 * sign * through
  }
  if (i === 1) {
    yaw *= 0.832
    y -= 0.16 + 0.049 * cos(beat * 0.5) + 0.127 * coil
    shift += 0.164 * slip - 0.127 * sign * coil
  }
  if (i === 2) {
    yaw *= 0.318
    y -= 0.106 - 0.093 * pulse - 0.173 * hit
    shift += 0.113 * rock
  }
  if (i === 3) {
    yaw *= ram ? 0.203 : 0.584
    y -= 0.129 + 0.069 * coil
    shift *= 0.686
    y += 0.023 * coil * sin(45 * t)
    yaw += 0.071 * coil * sin(t * 28)
  }
  root.position.copy(f.pos)
  root.position.y = air * scale
  y -= 0.112 * landing
  shift -= 0.112 * bank
  if (f.status.shock) shift += sin(t * 110) * 0.061
  root.rotation.y = f.yaw
  body.position.set(
    shift * (1 - drop),
    mix(y, 0.292, drop),
    mix(
      0.036 +
        0.051 * breath +
        0.173 * drive +
        (ram ? 0.28 * hit : 0) -
        (0.114 + 0.078 * bolt) * coil -
        0.262 * hurt -
        0.092 * guardHit +
        0.055 * probe,
      -0.15,
      drop,
    ),
  )
  body.rotation.order = 'YXZ'
  body.rotation.set(
    mix(
      0.106 +
        0.066 * breath +
        0.077 * walk +
        0.081 * block +
        0.052 * dash +
        0.178 * thrust +
        0.152 * landing +
        (0.193 + bolt * 0.071) * drive -
        0.17 * rise * hit -
        0.469 * hurt +
        0.051 * slip +
        0.066 * probe +
        [0.012, -0.083, 0.125, 0.304][i] -
        0.062 * ram * hit -
        0.105 * guardHit,
      -1.568,
      drop,
    ),
    yaw * (1 - drop * 0.919),
    (0.081 * rock +
      0.17 * stride +
      0.234 * bank -
      0.154 * drive * sign +
      hurt * lean * 0.24 +
      0.089 * coil * sign -
      0.136 * slip) *
      (1 - drop),
  )
  rib.scale.y = 1 + breath * 0.012 + 0.024 * coil - 0.031 * hurt
  body.updateMatrix()
  function local(x, y, z) {
    return V(x, y, z).applyMatrix4(body.matrix)
  }
  hips.position.copy(body.position)
  hips.rotation.order = 'YXZ'
  hips.rotation.set(
    body.rotation.x * 0.64,
    body.rotation.y * 0.59 - 0.113 * stride,
    body.rotation.z * 0.44,
  )
  face.h.position.set(
    0,
    1.438 + [0.033, -0.074, -0.115, -0.082][i] + 0.016 * breath + dash * 0.027,
    0.149 + 0.023 * rock + (i === 3 ? 0.179 : 0),
  )
  face.h.rotation.order = 'YXZ'
  let expression = show ? 0.113 * sin(t * 1.52) + 0.053 : 0.037 * rock
  face.h.rotation.set(
    -0.086 +
      [0, 0.047, -0.135, -0.294][i] +
      (i === 2 ? 0.215 * through : i === 0 ? 0.086 * drive : 0) +
      ram * hit * 0.621 -
      0.241 * victory +
      0.047 * pulse +
      0.021 * breath +
      0.01 * block -
      0.145 * drive -
      0.39 * hurt +
      0.128 * drop -
      0.11 * guardHit +
      0.065 * probe,
    -yaw * 0.78 + expression + 0.35 * lean * hurt,
    -0.052 * rock +
      0.106 * drive * sign +
      (i === 2 ? 0.187 * slip : i === 0 ? 0.203 * coil * sign : 0) +
      0.191 * hurt * lean +
      0.073 * slip,
  )
  if (ram && hit > 0) {
    // Move the crown towards the contact while keeping the neck connected.
    let headPoint = local(face.h.position.x, face.h.position.y, face.h.position.z)
    let wanted = a.target.clone().sub(root.position).applyAxisAngle(Y, -f.yaw).divideScalar(scale)
    let diff = wanted
      .sub(headPoint)
      .sub(V(0, 0.218, 0.682))
      .clampLength(0, 0.291)
    face.h.position.addScaledVector(diff.applyQuaternion(body.quaternion.clone().invert()), hit)
  }
  face.h.updateMatrix()
  let blink = pow(max(0, cos(t * 2.16 + i)), 155)
  face.jaw.rotation.x = -0.088 * max(0, breath) - 0.39 * hit - 0.502 * hurt - 0.071 * block
  for (let j = 0; j < 2; j++) {
    let s = j ? 1 : -1,
      ear = face.ear[j],
      eye = face.eyes[j]
    eye.orb.scale.y = max(
      0.045,
      1 - 0.914 * blink - 0.69 * hurt - 0.21 * coil - 0.31 * block - 0.94 * drop,
    )
    eye.brow.rotation.z = s * (0.087 * hit + 0.205 * coil - 0.192 * breath - 0.162 * hurt)
    ear.rotation.order = 'ZXY'
    ear.rotation.z =
      -s * ((i === 2 ? 0.268 : 0.11) + 0.069 * sin(beat - 0.59 + j) + 0.123 * hurt + 0.13 * block)
    ear.rotation.x =
      -(i === 2 ? 0.321 : 0.05) +
      0.082 * sin(beat - 0.72 + j * 0.31) -
      0.591 * drive -
      0.414 * dash +
      0.322 * hurt +
      0.097 * coil +
      (i === 2 ? 0.15 : 0) * sin(beat - 0.9) +
      0.126 * probe
    ear.rotation.y = s * 0.266
  }
  train.parent.position.copy(body.position)
  train.parent.position.y -= 0.061
  train.parent.position.z -= (i === 1 ? 0.443 : 0.29) * w
  train.parent.rotation.y = 0.35 * yaw
  train.parent.visible = drop < 0.4
  train.parts.forEach((o, n) => {
    o.rotation.x =
      n === 0
        ? -0.83 + 0.205 * walk - 0.307 * drive + 0.161 * hurt
        : n < 4
          ? -0.063
          : 0.194 + 0.087 * sin(t * 4.66 - n * 0.299)
    o.rotation.y =
      n === 0
        ? 0.655 * sin(beat * 0.217) + 0.412 * slip + 0.48 * stride - 0.53 * sign * drive
        : 0.125 * sin(t * 2.78 - n * 0.386)
  })
  floor.position.y = 0.019 - air
  floor.material.opacity = 0.63 - 0.359 * leap
  floor.position.z = -0.357 * drop
  floor.scale.set(2.336 + drop, 1.819 + 2.493 * drop, 1)
  let stance = { a, hit, coil, sign, through, superMove, ready, progress, hook, rise, follow, ram }
  for (let j = 0; j < 2; j++) {
    let { a, hit, coil, sign, through, superMove, ready, progress, hook, rise, follow, ram } = stance
    if (f.returning?.j === j) {
      a = f.returning
      progress = clamp(a.timer / a.duration)
      sign = a.side
      follow = hit = rewind(progress, a.connected)
      coil = 0
      through = -sin(PI * progress) * 0.11
      superMove = false
      ready = a.heavy
      hook = +(a.kind === 'hook')
      rise = +(a.kind === 'upper')
      ram = 0
    }
    let limb = parts[j],
      s = limb.s,
      lead = s === 1,
      active = s === sign,
      pull = active ? coil : 0,
      extension = active ? max(0, hit) : 0
    let sway = (f.arms[j].sway || 0) * (1 - extension)
    let retract = active && a.phase === 'back' ? sin(PI * progress) ** 2 : 0
    // Rotate around the toe on the rear foot during a committed shot.
    let planted = walk * sin(phase) * s,
      lift = walk * max(0, s * cos(phase))
    let pivot =
      (lead ? 0.032 : 0.317) * drive +
      (lead ? 0.081 : 0.039) * coil +
      0.068 * max(0, pulse * s) * lightFoot +
      0.164 * max(0, dash * f.dashSide * s)
    let bound = (i === 2 ? 0.063 * max(0, pulse) : 0) * (1 - walk)
    let step =
      (s * ([0.361, 0.22, 0.289, 0.519][i] + 0.073 * drive) +
        0.315 * planted * f.forward +
        (lead ? 0.205 : 0.071) * drive -
        0.103 * pull) *
      (1 - drop)
    let foot = V(
      s * ([0.482, 0.572, 0.393, 0.492][i] * w + 0.064 * dash) - 0.236 * planted * stride,
      0.162 * lift +
        0.36 * pivot +
        bound +
        (i === 2 ? 0.14 * hit : 0) +
        0.047 * through * (lead ? 1 : 0),
      step,
    )
    foot.x += leap * (s * 0.135 + 0.16 * f.airSide) + 0.153 * dash * f.dashSide * s
    foot.z += s * 0.24 * thrust - 0.125 * leap - 0.188 * thrust
    foot.y += leap * (0.28 + 0.176 * s * (f.airFront - f.airSide)) + 0.155 * max(0, s * bank)
    foot.lerp(V(0.534 * s, 0.194, 1.013 + 0.22 * s), drop)
    limb.boot.position.copy(foot)
    limb.boot.rotation.set(0, 0, 0, 'YXZ')
    limb.boot.rotation.y = 0.189 * s - 0.048 + 0.216 * yaw - 0.239 * stride - 0.266 * drive * sign
    limb.boot.rotation.x = lift * 0.34 + pivot - 1.2 * drop
    limb.shade.position.set(foot.x, 0.014 - air, foot.z + 0.071)
    limb.shade.material.opacity = (0.87 - lift * 0.494) * (1 - leap * 0.9)
    let hip = V(0.227 * s * w, -0.081, 0)
      .applyQuaternion(hips.quaternion)
      .add(hips.position)
    // Solve from the actual ankle pivot. A planted sole should stay flat.
    const pitch = limb.boot.rotation.x
    const floorLift = max(0, 0.37 * sin(pitch), -0.163 * sin(pitch))
    limb.boot.position.y = max(foot.y, floorLift)
    let ankle = V(0, 0.315, 0).applyQuaternion(limb.boot.quaternion).add(limb.boot.position)
    let knee = bend(hip, ankle, V(s * 0.787 - 0.26 + 0.11 * stride, 0.05 + drop, 1 - drop), 0.501)
    rollAnkle(limb.boot, knee.clone().sub(ankle).normalize())
    bone(limb.bones[2], hip, knee, V(0, 0, -1))
    bone(limb.bones[3], knee, ankle, V(0, 0, -1))
    let socket = local(
      s * 0.518 * w,
      0.885 + extension * 0.085 + block * 0.089,
      0.05 + extension * 0.087,
    )
    let skull = face.h.position.clone().applyMatrix4(body.matrix),
      fist,
      aim
    let tilt = sin(beat * 0.51 + s * 1.55),
      pad = 1 - block
    if (i === 1) {
      fist = socket.clone()
      aim = Z.clone()
    } else if (i === 3) {
      fist = V(
        s * (0.837 - 0.424 * block),
        y + 0.391 + 0.051 * s + 0.54 * block - 0.106 * coil,
        0.751 + s * 0.145 * pad + 0.523 * block - 0.461 * drive * ram - 0.281 * pull,
      )
      aim = V(0.143 * s, -0.541 + 0.805 * block, 0.786).normalize()
    } else if (i === 2) {
      fist = V(
        s * (0.249 + 0.034 * block + 0.126 * coil),
        y + 0.69 + 0.047 * s + 0.085 * pulse - 0.162 * block,
        0.894 - 0.076 * block + 0.155 * drive + 0.128 * tilt,
      )
      aim = V(-s * 0.13, -0.83 + 0.45 * block, 0.414).normalize()
    } else {
      fist = V(
        s * (0.663 + 0.15 * slip - 0.223 * block + 0.207 * drive),
        y + 0.454 + 0.105 * s + 0.312 * block + 0.069 * tilt - 0.074 * drive,
        0.665 + s * 0.172 + 0.163 * block + 0.123 * probe - 0.406 * drive - 0.146 * pull,
      )
      aim = V(-s * 0.66, -0.42 + 0.44 * block, 0.734).normalize()
    }
    fist.x += s * 0.194 * hurt - 0.098 * stride
    fist.y -= 0.178 * hurt + 0.146 * guardHit
    fist.z -= 0.412 * hurt + 0.151 * guardHit
    fist.y += sway
    fist.z -= 0.6 * sway
    let ref
    if (active) {
      ref = (a.tip || a.target).clone().sub(root.position).applyAxisAngle(Y, -f.yaw).divideScalar(scale)
    }
    if (active && !limb.flex && !ram) {
      fist.lerp(ref, follow)
      fist.y += 0.29 * retract
      fist.x -= 0.511 * s * retract
      fist.x += s * (hook ? 0.586 : i === 1 ? 0.369 : 0.143) * through
      fist.y += through * (rise ? -0.613 : hook ? 0.196 : -0.076)
      aim
        .lerp(
          ref
            .clone()
            .sub(socket)
            .normalize()
            .add(V(-s * 0.27 * hook, rise * 0.37, 0))
            .normalize(),
          hit,
        )
        .normalize()
    }
    if (victory) {
      let goal =
        i === 2
          ? V(s * 0.304, 1.984, 0.767)
          : i === 3
            ? V(s * 1.27, 1.83, 0.682)
            : V(s * 0.91, s === 1 || i === 1 ? 3.087 : 1.58, 0.513)
      fist.lerp(goal, victory)
      aim.lerp(Z, victory).normalize()
    }
    fist.lerp(V(s * 1.18, 0.272, -0.614 + s * 0.44), drop)
    if (i === 3)
      limb.fist.scale.setScalar(
        (1.415 + 0.58 * extension * (1 - ram)) * (f.status.broken && f.disabled === j ? 0.76 : 1),
      )
    const solid = 1 - drop
    const chest = local(0, 0.627, 0.045)
    const muzzle = local(0, 1.307, i === 3 ? 0.583 : 0.357)
    if (i !== 1) {
      // Keep the resting paws clear of the ribcage, knee and muzzle.
      let r = [0.197, 0, 0.146, 0.314][i]
      let parked = solid * (i === 3 ? 1 - extension * (1 - ram) : 1)
      let width = i === 3 ? 0.51 : i === 2 ? 0.296 : 0.407
      separate(fist, chest, width + r, parked)
      separate(fist, muzzle, (i === 3 ? 0.464 : 0.319) + r, parked)
      separate(fist, knee, 0.158 + r, parked)
      const sideClearance = i === 3 ? 0.363 : i === 2 ? 0.218 : 0.281
      fist.x += s * max(0, sideClearance - fist.x * s) * parked
    }
    limb.fist.position.copy(fist)

    let tracer = fist
    if (limb.flex) {
      let hare = i === 2
      const anchor =
        i === 1
          ? socket.clone()
          : V(s * (hare ? 0.156 : 0.427), hare ? 0.312 : 0.137, hare ? -0.062 : -0.023)
              .applyMatrix4(face.h.matrix)
              .applyMatrix4(body.matrix)
      let ease = active ? through : 0
      let sling = active && a.phase === 'back' ? sin(PI * clamp(a.timer / a.duration)) ** 2 : 0
      let wind = sin(beat * 0.62 - s * 0.68),
        turn = sin(beat * 0.5 + 0.42 + s * 0.7)
      let tip = skull.clone(),
        b = anchor.clone(),
        c
      if (i === 1) {
        let beatWing = sin(t * 4.65 + s * 0.16) * 0.111 + leap * (0.256 + 0.451 * sin(8.23 * t))
        let width = 1.18 + 0.07 * show + 0.442 * leap + 0.16 * wind - 0.705 * block
        tip.set(
          s * width,
          y + 0.995 + 0.141 * s + beatWing + 0.477 * pull + victory * 0.775,
          0.837 + 0.172 * s + 0.156 * turn - 0.74 * pull + 0.358 * block,
        )
        b.add(
          V(
            s * (1.194 + 0.418 * leap),
            0.91 + 0.32 * pull + 0.23 * wind + beatWing,
            -0.804 + 0.206 * block,
          ),
        )
        c = tip.clone().add(V(s * (0.66 + 0.249 * block), 0.361 + 0.166 * wind + beatWing, -0.364))
      } else if (hare) {
        // The base stays at the crown. The ear folds forward; the curled tip strikes.
        tip.add(
          V(
            s * (0.971 + 0.082 * tilt - 0.317 * block),
            0.634 - 0.123 * s + 0.113 * wind + 0.218 * pull - 1.081 * block + 0.317 * victory,
            0.727 + 0.182 * s + 0.123 * turn - 0.756 * pull + 0.267 * block,
          ),
        )
        b.add(
          V(
            s * (0.164 + 0.18 * slip + 0.54 * pull),
            1.239 - 0.366 * block + 0.205 * coil,
            0.081 - 0.295 * pull - 0.38 * drive,
          ),
        )
        c = tip
          .clone()
          .add(V(s * (0.229 + 0.192 * pull), 0.771 + 0.193 * block + 0.271 * pull, -0.11 - 0.351 * pull))
      } else {
        tip.add(
          V(
            s * (1.092 + 0.087 * wind - 0.528 * block),
            -0.658 - 0.153 * s + 0.112 * turn + 0.39 * block + 0.257 * pull + 0.436 * victory,
            0.674 + 0.159 * s + 0.156 * tilt - 0.512 * pull + 0.443 * block,
          ),
        )
        b.add(V(s * (0.663 + 0.112 * pull), 0.068 + 0.268 * pull + 0.116 * tilt, -0.179 - 0.412 * pull))
        c = tip.clone().add(V(s * 0.172, -0.228 - 0.17 * pull, -0.701))
      }
      tip.y += 1.38 * sway
      tip.z -= 0.93 * sway
      tip.x += s * 0.65 * sway
      b.y += 0.39 * sway
      c.y += 1.2 * sway
      if (active) {
        tip.lerp(ref, follow)
        let length = tip.distanceTo(anchor)
        let extension = clamp((length - 1.4) / 4.4)
        let sweepSide = s * (0.513 + extension * (hook ? 1.532 : 0.882)) - (a.steer || 0) * extension
        let loft = hare ? 1.305 : i === 1 ? 0.918 : rise ? -0.717 : hook ? 0.512 : -0.724
        let whip = extension * sin(PI * progress) * (a.phase === 'back' ? -1 : 1)
        let recoil = a.phase === 'back' ? sin(progress * PI) : 0
        let swing = s * recoil * (hook ? 0.95 : 0.635) - retract * (a.steer || 0) * 0.45
        tip.x += swing
        tip.y +=
          recoil * (hare ? 0.515 : i === 1 ? -0.667 : -0.394) + retract * 0.318 * sin(TAU * progress)
        tip.z -= retract * 0.396
        b.lerp(
          anchor
            .clone()
            .lerp(tip, 0.252)
            .add(V(sweepSide, loft + 0.151 * wind + (i === 0 ? 1.373 : 0.491) * whip, 0)),
          hit,
        )
        c.lerp(
          anchor
            .clone()
            .lerp(tip, 0.711)
            .add(
              V(sweepSide * 0.81 - swing, (rise ? -0.61 : loft * 0.685) - 0.41 * whip + 0.224 * ease, 0),
            ),
          hit,
        )
      }
      tip.x += s * 0.15 * sling
      tip.y += (hare ? -0.211 : 0.102) * sling
      c.y += (hare ? 0.289 : -0.36) * sling
      b.x += s * (0.09 * sin(t * 4.7 + s) + 0.292 * sling)
      tip.z -= 0.192 * guardHit
      tip.y -= 0.19 * hurt
      if (drop > 0) {
        let end = V(s * 1.147, hare ? 0.506 : 0.462, -1.27 - 0.427 * s)
        tip.lerp(end, drop)
        b.lerp(V(s * 0.425, 0.63, -2.31), drop)
        c.lerp(V(s * 1.195, 0.424, -2.203), drop)
      }
      // Shield the face and hands from the large knots while loading and
      // recovering. Let the travelling end-effector follow the hit test exactly.
      let free = active ? smooth((tip.distanceTo(anchor) - 1.64) / 0.864) : 0
      let settle = (1 - free) * solid
      let knotR = [0.463, 0.387, 0.455][i] * (1 + 0.254 * extension - 0.123 * block)
      if (settle > 0) {
        let oldTip = tip.clone()
        separate(tip, skull, knotR + [0.589, 0.418, 0.399][i], settle)
        separate(tip, muzzle, knotR + [0.37, 0.502, 0.334][i], settle)
        separate(tip, chest, knotR + 0.404, settle)
        if (i !== 1) separate(tip, fist, knotR + (hare ? 0.189 : 0.249), settle)
        tip.x += s * max(0, knotR + 0.078 - tip.x * s) * settle
        tip.z += max(0, 0.17 + 0.377 * block - tip.z) * settle
        let delta = tip.clone().sub(oldTip)
        c.addScaledVector(delta, 0.83)
        b.addScaledVector(delta, 0.19)
      }
      let tangent = limb.flex.move(anchor, b, c, tip, 0.293 * yaw, active ? a : null)
      if (limb.wing) limb.wing.follow(limb.flex.frames, extension, leap, drop, limb.flex.open)
      let volume =
        [1.535, 1.105, 1.956][i] *
        (1 + extension * (superMove ? 0.477 : 0.283) + pull * 0.094 - 0.132 * block)
      limb.knot.scale.setScalar(volume)
      limb.knot.position.copy(tip)
      limb.knot.quaternion.setFromUnitVectors(Z, tangent)
      limb.knot.rotateZ(s * (0.165 + 0.246 * wind + 0.634 * extension))
      tracer = tip
    } else if (ram && active) {
      tracer = V(0.39 * s, 0.23, 0.566)
        .applyMatrix4(face.h.matrix)
        .applyMatrix4(body.matrix)
      tracer.lerp(ref, hit)
    }
    if (limb.knot && f.status.broken && f.disabled === j) limb.knot.scale.multiplyScalar(0.726)
    limb.spark.position.copy(tracer)
    limb.spark.visible = (active && (superMove || (ready && coil > 0.23))) || f.riposte > 0
    limb.spark.material.opacity = superMove ? 0.675 : 0.44
    let {
      wrist,
      elbow,
      aim: axis,
    } = armChain(
      socket,
      fist,
      aim,
      V(s * (0.76 + 0.38 * extension + 0.578 * hook * through), -1 + extension * 0.47, -0.344),
      i,
      limb.fist.scale.x,
    )
    if (i !== 1) {
      limb.fist.quaternion.setFromUnitVectors(Z, axis)
      limb.fist.rotateZ(-s * (i === 3 ? 0.15 : 1.285))
    }
    if (limb.piston) {
      let p = limb.piston,
        L = socket.distanceTo(wrist)
      p.rig.visible = active && !ram && L > 1.26
      if (p.rig.visible) {
        let end = wrist.clone(),
          axis = end.clone().sub(socket).normalize()
        wrist.copy(socket).addScaledVector(axis, 1.14)
        elbow = bend(socket, wrist, V(0.36 * s, -1, -0.18), 0.613)
        let middle = wrist
          .clone()
          .lerp(end, 0.34)
          .add(V(0.46 * s, -0.47, 0.11))
        let far = wrist
          .clone()
          .lerp(end, 0.744)
          .add(V(0.185 * s, 0.24, 0))
        let straight = end.clone().sub(wrist).normalize()
        far.lerp(end.clone().addScaledVector(straight, -0.293), 0.674)
        p.move(wrist, middle, far, end, 0.23 * yaw, a)
      }
    }
    bone(limb.bones[0], socket, elbow, V(0, 0, -1))
    bone(limb.bones[1], elbow, wrist, V(0, 0, -1))
    if (f.arms) {
      let trail = f.arms[j]
      trail.tip.copy(tracer).multiplyScalar(scale).applyAxisAngle(Y, f.yaw).add(root.position)
      trail.reach = extension
      trail.phase = active ? a.phase : 'idle'
      trail.super = active && (superMove || ready)
    }
  }
}
