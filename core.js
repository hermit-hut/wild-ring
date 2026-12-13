import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export { T }
import {
  V,
  TAU,
  PI,
  sin,
  cos,
  abs,
  min,
  max,
  sqrt,
  pow,
  atan2,
  clamp,
  mix,
  smooth,
  exp,
} from './math.js'
export * from './math.js'
let seed = 8453
export const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(46, 1, 0.065, 115)
const canvas = document.getElementById('world')
export const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.02
scene.background = new T.Color(0x0e151f)
scene.fog = new T.FogExp2(0x233142, 0.034)
export function resize(scale = 1) {
  let w = window.innerWidth,
    h = window.innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7, Math.sqrt(3000000 / (w * h))) * scale)
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}
resize()
export function group(p, x = 0, y = 0, z = 0) {
  let g = new T.Group()
  p.add(g)
  g.position.set(x, y, z)
  return g
}
export function tex(w, h, paint, color = true) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  let a = c.getContext('2d')
  paint(a, w, h)
  let t = new T.CanvasTexture(c)
  if (color) t.colorSpace = T.SRGBColorSpace
  t.anisotropy = renderer.capabilities.getMaxAnisotropy() > 4 ? 4 : 2
  return t
}
export function grain(c, w, h, count, alpha = 0.1) {
  for (let i = 0; i < count; i++) {
    c.fillStyle =
      rnd() < 0.5 ? 'rgba(255,255,255,' + rnd() * alpha + ')' : 'rgba(0,0,0,' + rnd() * alpha + ')'
    c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.7, 1 + rnd() * 1.4)
  }
}
export function scratches(c, w, h, count, alpha = 0.24) {
  for (let i = 0; i < count; i++) {
    let x = rnd() * w,
      y = rnd() * h,
      dir = rnd() * 6,
      l = 2 + 35 * rnd() ** 4
    c.strokeStyle = 'rgba(255,255,255,' + rnd() * alpha + ')'
    c.lineWidth = 0.2 + rnd()
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + cos(dir) * l, y + sin(dir) * l)
    c.stroke()
  }
}
const weather = tex(
  512,
  512,
  (a, w, h) => {
    a.fillStyle = '#aaa'
    a.fillRect(0, 0, w, h)
    grain(a, w, h, 130000, 0.29)
    scratches(a, w, h, 1450, 0.95)
  },
  false,
)
export const mat = (color, metalness = 0.22, roughness = 0.56, extra = {}) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, ...extra })
export const enamel = (color, metal = 0.55, rough = 0.54) =>
  mat(color, metal, rough, { roughnessMap: weather, bumpMap: weather, bumpScale: 0.00085 })
export const flat = (color, intensity = 1, options = {}) =>
  new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(intensity), ...options })
export const black = mat(0x090c11, 0.23, 0.52),
  carbon = enamel(0x222733, 0.58, 0.64),
  iron = enamel(0x54606a, 0.82, 0.47),
  rim = mat(0xc1cad1, 0.87, 0.235),
  rubber = mat(0x14171b, 0.08, 0.69, { bumpMap: weather, bumpScale: 0.002 }),
  ivory = enamel(0xe3e6dc, 0.38, 0.55)
const unitBox = new T.BoxGeometry(),
  unitBall = new T.SphereGeometry(1, 24, 16),
  unitTube = new T.CylinderGeometry(1, 1, 1, 24),
  unitPlane = new T.PlaneGeometry()
export function mesh(p, geo, m, x = 0, y = 0, z = 0, shadow = true) {
  let o = new T.Mesh(geo, m)
  o.position.set(x, y, z)
  p.add(o)
  o.castShadow = o.receiveShadow = shadow
  return o
}
export function box(p, m, x, y, z, w, h, d) {
  let o = mesh(p, unitBox, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function ball(p, m, x, y, z, w, h = w, d = w) {
  let o = mesh(p, unitBall, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function tube(p, m, x, y, z, r, h, axis = 'y', r2 = r, n = 24) {
  let o = mesh(p, r == r2 && n == 24 ? unitTube : new T.CylinderGeometry(1, r2 / r, 1, n), m, x, y, z)
  o.scale.set(r, h, r)
  if (axis == 'z') o.rotation.x = PI / 2
  else if (axis == 'x') o.rotation.z = -PI / 2
  return o
}
export function hoop(p, m, x, y, z, r, s, axis = 'z', n = 36) {
  let o = mesh(p, new T.TorusGeometry(r, s, 7, n), m, x, y, z)
  if (axis == 'y') o.rotation.x = -PI / 2
  if (axis == 'x') o.rotation.y = PI / 2
  return o
}
const Y = V(0, 1, 0)
export function link(p, m, a, b, r, r2 = r, n = 12) {
  let o = tube(p, m, 0, 0, 0, r, a.distanceTo(b), 'y', r2, n)
  o.position.lerpVectors(a, b, 0.5)
  o.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize())
  return o
}
export function plane(p, m, x, y, z, w, h) {
  let o = mesh(p, unitPlane, m, x, y, z, false)
  o.scale.set(w, h, 1)
  return o
}
export function panel(p, m, verts) {
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts.flat(), 3))
  let idx = []
  for (let j = 2; j < verts.length; j++) idx.push(0, j - 1, j)
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(p, geo, m)
}
// A section is [height, half-width, half-depth, offsetZ, offsetX, roundness].
export function loft(p, m, rings, exponent = 0.8, N = 32, distort) {
  let v = [],
    uv = [],
    idx = [],
    geo = new T.BufferGeometry()
  for (let i = 0; i < rings.length; i++) {
    let [y, x, z, cz = 0, cx = 0, e = exponent] = rings[i]
    let f = (t) => Math.sign(t) * pow(abs(t), e)
    for (let j = 0; j <= N; j++) {
      let a = (j * TAU) / N,
        pt = [cx + x * f(sin(a)), y, cz + z * f(cos(a))]
      if (distort) distort(pt, a, i)
      v.push(...pt)
      uv.push(j / N, i / (rings.length - 1))
      if (i * j) {
        let k = i * (N + 1) + j
        idx.push(k - N - 2, k - N - 1, k, k - N - 2, k, k - 1)
      }
    }
  }
  let t = (rings.length - 1) * (N + 1)
  for (let j = 2; j < N; j++) idx.push(0, j, j - 1, t, t + j - 1, t + j)
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  let normals = geo.getAttribute('normal')
  for (let k = 0; k < t + 1; k += N + 1) {
    let n = V()
      .fromBufferAttribute(normals, k)
      .add(V().fromBufferAttribute(normals, k + N))
      .normalize()
    normals.setXYZ(k, n.x, n.y, n.z)
    normals.setXYZ(k + N, n.x, n.y, n.z)
  }
  return mesh(p, geo, m)
}
// Merge pieces on each rigid bone so detailed surfaces can share draw calls.
export function weld(p, shadows = true) {
  let batches = new Map()
  p.updateWorldMatrix(true, true)
  let inv = p.matrixWorld.clone().invert()
  p.traverse((o) => {
    if (!o.isMesh) return
    if (!batches.has(o.material)) batches.set(o.material, [])
    let g = o.geometry.clone()
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    if (!g.attributes.uv)
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    batches.get(o.material).push(g)
  })
  p.clear()
  for (let [m, gs] of batches) mesh(p, mergeGeometries(gs), m, 0, 0, 0, shadows && !m.transparent)
  return p
}
export const glowTex = tex(128, 128, (c) => {
  let a = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  a.addColorStop(0, '#ffffffff')
  a.addColorStop(0.16, '#ffffff80')
  a.addColorStop(0.42, '#ffffff2e')
  a.addColorStop(1, '#ffffff00')
  c.fillStyle = a
  c.fillRect(0, 0, 128, 128)
})
export function glow(p, x, y, z, w, h, col, intensity = 0.6) {
  let o = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTex,
      transparent: true,
      opacity: intensity,
      color: col,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
  )
  o.position.set(x, y, z)
  o.scale.set(w, h, 1)
  p.add(o)
  return o
}
export function paintLogo(c, x, y, s, col) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  c.fillStyle = col
  c.scale(0.014, 0.014)
  c.translate(-50, -44)
  c.fill(new Path2D('M16 65q18-27 34-27t34 27q12 19-6 23c-9 2-17-6-28-6s-19 8-28 6q-18-4-6-23Z'))
  for (let i of [-1, 1])
    for (let j = 0; j < 2; j++) {
      c.beginPath()
      c.ellipse(50 + (j ? 37 : 14) * i, j ? 40 : 19, 9, 14, i * (j ? 0.42 : 0.19), 0, TAU)
      c.fill()
    }
  c.restore()
}
export function decal(p, x, y, z, w, h, word, col = '#fff', turn = 0) {
  let t = tex(256, 128, (c) => {
    c.fillStyle = col
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    if (word === 'logo') paintLogo(c, 120, 64, 121, col)
    else {
      c.font = 'italic 1000 142px Arial, sans-serif'
      c.fillText(word, 128, 73, 226)
    }
  })
  let o = plane(
    p,
    flat(0xffffff, 1, {
      map: t,
      transparent: true,
      alphaTest: 0.1,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    x,
    y,
    z,
    w,
    h,
  )
  o.rotation.y = turn
  return o
}
function env() {
  let w = 512,
    h = 256,
    data = new Uint16Array(w * h * 4)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let phi = (j / h - 0.5) * PI,
        theta = (i / w - 0.5) * TAU
      let x = cos(phi) * cos(theta),
        y = sin(phi),
        z = cos(phi) * sin(theta)
      let b = y < 0 ? 0.14 + 0.17 * -y : 0.13 + y * 0.24
      let a = b * 0.83,
        c = b,
        d = b * 1.2
      let light = (v, r, g, b) => {
        a += v * r
        c += v * g
        d += v * b
      }
      if (y > 0.65 && y < 0.91 && abs(z) < 0.32) light(4.7, 0.8, 0.91, 1)
      if (y > 0.1 && y < 0.64 && abs(x + 0.66) < 0.16 && z > 0) light(5, 1, 0.83, 0.72)
      if (y > -0.15 && y < 0.66 && abs(z + 0.4) < 0.08 && x > 0) light(9, 0.63, 0.85, 1)
      if (y > -0.18 && y < 0.48 && abs(z + 0.32) < 0.05 && x < 0) light(9, 1, 0.34, 0.1)
      if (y > 0.016 && y < 0.06 && abs(sin(13 * theta)) > 0.2) light(2, 0.64, 0.75, 1)
      let k = (j * w + i) * 4
      for (let v of [a, c, d, 1]) data[k++] = T.DataUtils.toHalfFloat(v)
    }
  let hdr = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType)
  hdr.mapping = T.EquirectangularReflectionMapping
  hdr.needsUpdate = true
  scene.environment = hdr
  scene.environmentIntensity = 0.89
}
env()
