import {
  T,
  V,
  TAU,
  PI,
  sin,
  cos,
  pow,
  abs,
  min,
  max,
  clamp,
  mix,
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
  plane,
  paintLogo,
  rnd,
  grain,
  scratches,
} from './core.js'
const gold = flat(0xff5930, 2.5),
  cyan = flat(0x2ec5ff, 2.8),
  white = flat(0xe0f5ff, 6),
  amber = flat(0xffaf64, 4)
const concrete = mat(0x333e46, 0.11, 0.87),
  darkMetal = mat(0x141b27, 0.64, 0.51),
  structure = group(scene),
  crowd = group(scene),
  fences = [],
  flashes = []
const panelMap = tex(1536, 256, (c, w, h) => {
  c.fillStyle = '#0b111a'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#dde6f0'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.font = '1000 italic 154px Arial'
  c.fillText('WILD RING', 771, 136, 926)
  for (let s of [0, 1]) paintLogo(c, 167 + 1185 * s, 128, 109, '#ff8741')
  c.fillStyle = '#0004'
  for (let i = 0; i < h; i += 5) c.fillRect(0, i, w, 2)
})
const boards = flat(0xffffff, 1.6, { map: panelMap })
function floorPaint(c, w, h) {
  let r = w / 2
  c.translate(r, r)
  c.fillStyle = '#29323b'
  c.fillRect(-r, -r, w, h)
  function poly(radius, col, line = 0) {
    c.beginPath()
    for (let i = 0; i < 8; i++)
      c.lineTo(radius * sin(((i + 0.5) * PI) / 4), radius * cos(((i + 0.5) * PI) / 4))
    c.closePath()
    if (line) {
      c.lineWidth = line
      c.strokeStyle = col
      c.stroke()
    } else {
      c.fillStyle = col
      c.fill()
    }
  }
  function circle(radius, col, line = 0) {
    c.beginPath()
    c.arc(0, 0, radius, 0, TAU)
    if (line) {
      c.strokeStyle = col
      c.lineWidth = line
      c.stroke()
    } else {
      c.fillStyle = col
      c.fill()
    }
  }
  let ink = '#222d33',
    paper = '#d6d5c4',
    org = '#ff7832'
  poly(r * 0.925, '#495159')
  poly(r * 0.87, paper, 7)
  poly(r * 0.826, org, 22)
  poly(r * 0.808, '#747986')
  poly(r * 0.795, '#464d53', 3)
  poly(r * 0.722, '#a7a1a0')
  for (let i = 0; i < 8; i++) {
    c.save()
    c.rotate((i * PI) / 4)
    c.translate(0, -r * 0.778)
    c.fillStyle = ink
    for (let j = -13; j <= 13; j++) {
      c.save()
      c.translate(j * 21, 0)
      c.transform(1, 0, -0.5, 1, 0, 0)
      c.fillRect(-7, -12, 14, 24)
      c.restore()
    }
    c.fillStyle = paper
    c.font = 'italic 900 53px Arial'
    c.textAlign = 'center'
    c.fillText(i % 2 ? 'W I L D   /   0 1' : 'WILD RING', 0, -36)
    c.fillStyle = ink
    c.fillRect(-238, 91, 476, 54)
    c.fillStyle = paper
    c.font = '900 33px Arial'
    c.fillText(i % 2 ? 'F I G H T   /   N I G H T' : 'S E C T O R     0 7', 0, 130)
    c.restore()
  }
  circle(r * 0.61, paper, 9)
  circle(r * 0.599, ink, 2)
  circle(r * 0.405, '#868e91', 3)
  circle(r * 0.337, ink, 7)
  circle(r * 0.322, paper, 3)
  circle(r * 0.3, '#303b43')
  circle(r * 0.286, '#1e272f', 9)
  circle(r * 0.244, '#465059', 2)
  for (let i = 0; i < 120; i++) {
    c.rotate(TAU / 120)
    c.fillStyle = i % 15 === 0 ? org : ink
    c.fillRect(i % 15 === 0 ? -7 : -2, r * 0.618, i % 15 === 0 ? 14 : 4, i % 5 ? 9 : 25)
    c.fillStyle = paper
    c.fillRect(-1.5, r * 0.255, 3, i % 5 ? 6 : 21)
  }
  for (let s of [-1, 1]) {
    c.fillStyle = s > 0 ? org : '#006ea5'
    c.fillRect(-169, s * r * 0.409 - 12, 338, 24)
    c.fillRect(-82, s * r * 0.439 - 4, 164, 8)
  }
  paintLogo(c, -12, -21, 195, paper)
  c.fillStyle = org
  c.fillRect(-142, 108, 284, 8)
  c.fillStyle = paper
  c.font = 'italic 900 42px Arial'
  c.textAlign = 'center'
  c.fillText('WILD RING', 0, 163)
  c.translate(-r, -r)
  // Stains, seams, scuffs and the canvas weave
  for (let j = 0; j < 1450; j++) {
    let x = rnd() * w,
      y = rnd() * h,
      a = 2 + rnd() ** 4 * 123,
      g = c.createRadialGradient(x, y, 0, x, y, a)
    g.addColorStop(0, rnd() < 0.7 ? '#13162524' : '#ffeed827')
    g.addColorStop(1, '#1e223000')
    c.fillStyle = g
    c.fillRect(x - a, y - a, 2 * a, 2 * a)
  }
  for (let i = 0; i < w; i += w / 12) {
    c.fillStyle = '#181c2729'
    c.fillRect(i, 0, 1, h)
    c.fillRect(0, i, w, 1)
    c.fillStyle = '#ffffff2e'
    c.fillRect(i + 1, 0, 1, h)
    c.fillRect(0, i + 1, w, 1)
  }
  grain(c, w, h, 440000, 0.25)
  scratches(c, w, h, 8000, 0.41)
}
let deck = tex(2048, 2048, floorPaint)
deck.anisotropy = 8
let floor = plane(
  scene,
  mat(0xc2bfce, 0.18, 0.68, { map: deck, bumpMap: deck, bumpScale: 0.01 }),
  0,
  0,
  0,
  21.5,
  21.5,
)
floor.rotation.x = -PI / 2
floor.receiveShadow = true
let below = box(scene, black, 0, -0.91, 0, 50, 0.81, 50)
below.castShadow = false
const R = 8.35,
  width = 2 * R * Math.tan(PI / 8)
function rails(i) {
  let g = group(scene)
  g.rotation.y = (i * PI) / 4
  let q = group(g, 0, 0, -R),
    ac = i % 4 ? white : i === 0 ? cyan : gold
  for (let j = 0; j < 4; j++) {
    let y = 0.38 + j * 0.401
    tube(q, j === 3 || !j ? rubber : iron, 0, y, 0, 0.042, width + 0.05, 'x', 0.042, 10)
    if (j === 3 || !j) box(q, ac, 0, y + 0.018, 0.028, width, 0.012, 0.027)
    for (let x of [-2.09, 2.09]) box(q, black, x, y, 0, 0.132, 0.109, 0.102)
  }
  for (let x of [-2.09, 2.09]) box(q, rubber, x, 0.981, -0.011, 0.081, 1.24, 0.045)
  let x = width / 2
  box(q, darkMetal, x, 0.95, 0, 0.36, 1.96, 0.35)
  tube(q, black, x, 1, 0.045, 0.27, 1.846, 'y', 0.26, 8)
  for (let y of [0.234, 1.71, 1.95]) tube(q, ac, x, y, 0.045, 0.274, 0.04, 'y', 0.274, 8)
  for (let j of [-1, 0, 1])
    box(q, ac, x, 0.995 + j * 0.169, 0.323, 0.136, 0.061, 0.015).rotation.z = -0.34
  box(q, black, 0, 0.04, 0, width, 0.18, 0.19)
  box(q, ac, 0, 0.146, 0.019, width, 0.018, 0.08)
  weld(g, false)
  fences.push({ g, x: sin((i * PI) / 4), z: cos((i * PI) / 4) })
}
// tiered gallery, corner trusses and lighting gantries
function stand(i) {
  let g = group(structure)
  g.rotation.y = (i * PI) / 4
  let side = i % 2 ? gold : cyan
  box(g, concrete, 0, 6, -20.6, 17.36, 17, 1.21)
  box(g, darkMetal, 0, 2.01, -15.83, 13.8, 5, 1.26)
  box(g, black, 0, 0.663, -11, 9.24, 1.63, 0.7)
  plane(g, boards, 0, 0.731, -10.638, 8.84, 1.18)
  box(g, side, 0, 1.37, -10.58, 8.81, 0.041, 0.07)
  for (let x of [-1, 1]) {
    box(g, concrete, x * 6.97, 5.2, -17.4, 1.26, 12, 2.26)
    for (let j = 0; j < 3; j++)
      box(g, j === 0 ? white : side, x * (6.61 + 0.267 * j), 6.06, -16.201, 0.09, 7.67, 0.09)
    for (let a of [-0.23, 0.23]) tube(g, iron, x * 4.71 + a, 5.8, -11.94, 0.084, 11.6, 'y', 0.084, 8)
    for (let j = 0; j < 13; j++)
      box(g, iron, x * 4.71, j * 0.866, -11.94, 0.08, 1.024, 0.08).rotation.z = (j % 2 ? 1 : -1) * 0.526
    for (let y of [2.55, 3.12, 3.69, 4.26, 4.83])
      box(g, side, x * 5.4, y, -13.7, 0.73, 0.066, 0.12).rotation.z = 0.46 * x
    link(g, darkMetal, V(x * 6.9, 9.84, -16.82), V(x * 2.33, 14.37, -6.71), 0.283, 0.353, 6)
  }
  box(g, darkMetal, 0, 5.12, -15.56, 13.2, 1.17, 0.81)
  plane(g, boards, 0, 5.06, -15.12, 7.25, 1)
  for (let y of [4.48, 5.74]) {
    box(g, iron, 0, y, -15.065, 12.8, 0.123, 0.19)
    box(g, side, 0, y, -14.926, 12.7, 0.04, 0.021)
  }
  for (let y of [6.04, 6.57]) tube(g, iron, 0, y, -15.44, 0.039, 12.84, 'x')
  for (let j = -8; j <= 8; j++) tube(g, iron, j * 0.78, 6.21, -15.44, 0.031, 0.91)
  for (let y of [8.52, 9.28]) {
    box(g, iron, 0, y, -9.91, 8.73, 0.13, 0.179)
    box(g, side, 0, y, -9.802, 6.92, 0.027, 0.051)
  }
  for (let j = -7; j < 8; j++)
    box(g, iron, j * 0.59, 8.9, -9.91, 0.058, 0.978, 0.091).rotation.z = j % 2 ? 0.61 : -0.61
  for (let j of [-1, 1]) {
    let lamps = group(g, 2.32 * j, 8.62, -9.12)
    lamps.rotation.x = 0.58
    lamps.rotation.y = -0.22 * j
    box(lamps, black, 0, 0, -0.08, 2.87, 1.12, 0.35)
    for (let b of [-1, 1])
      for (let a = -2; a <= 2; a++) {
        tube(lamps, iron, a * 0.537, b * 0.261, 0.103, 0.242, 0.135, 'z', 0.24, 10)
        tube(lamps, white, a * 0.537, b * 0.261, 0.181, 0.194, 0.051, 'z', 0.207, 12)
      }
    let pos = lamps.localToWorld(V(0, 0, 0.355))
    glow(scene, pos.x, pos.y, pos.z, 7.85, 4.77, 0xaaddff, 0.72)
    let shot = V(2.32 * j, 8.6, -9).applyAxisAngle(V(0, 1, 0), g.rotation.y)
    beam(shot, V(-0.5 * j, 0, -1).applyAxisAngle(V(0, 1, 0), g.rotation.y))
  }
  for (let x of [-4, 4]) {
    let light = group(g, x, 4, -14.92)
    for (let a = -1; a <= 1; a++) box(light, white, a * 0.48, 0, 0, 0.392, 0.161, 0.16)
    let pos = light.localToWorld(V(0, 0, 0.17))
    glow(scene, pos.x, pos.y, pos.z, 4, 1.6, 0x95d2ff, 0.84)
  }
}
function beam(start, end) {
  let dist = start.distanceTo(end),
    geo = new T.CylinderGeometry(0.69, 2.37, dist, 18, 1, true)
  let m = new T.ShaderMaterial({
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;void main(){float i=pow(vUv.y,2.6)*.068;gl_FragColor=vec4(.59,.79,1.,i);}`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  let o = mesh(scene, geo, m, 0, 0, 0, false)
  o.position.lerpVectors(start, end, 0.5)
  o.quaternion.setFromUnitVectors(V(0, 1, 0), start.clone().sub(end).normalize())
}
// low-poly spectators, assembled once into a single vertex-color mesh
let people = [],
  colors = []
function fan(a, b, r, r2, col) {
  let color = new T.Color(col).multiplyScalar(0.113 + rnd() * 0.38),
    d = b.clone().sub(a).normalize(),
    h = V()
      .crossVectors(d, V(0, 0, 1))
      .normalize(),
    w = V().crossVectors(d, h)
  function point(t, p, u) {
    return p
      .clone()
      .addScaledVector(w, u * sin(t))
      .addScaledVector(h, u * cos(t))
  }
  for (let i = 0; i < 5; i++) {
    let t = (TAU * i) / 5,
      n = t + TAU / 5
    let x = point(t, a, r),
      y = point(n, a, r),
      z = point(t, b, r2),
      q = point(n, b, r2)
    let v = 0.78 + 0.11 * i
    for (let p of [x, y, z, z, y, q]) {
      people.push(p.x, p.y, p.z)
      colors.push(color.r * v, color.g * v, color.b * v)
    }
  }
}
for (let i = 0; i < 8; i++) {
  rails(i)
  stand(i)
  for (let j = 0; j < 8; j++) {
    let z = j < 5 ? -11.55 - j * 0.768 : -16.52 - (j - 5) * 0.848
    let n = Math.floor((-z * 0.82) / 0.631)
    for (let t = 0; t < n; t++) {
      let q = V(
        (t + rnd() * 0.4 + 0.35 - n / 2) * 0.631,
        (j < 5 ? 1.72 + j * 0.512 : 6.34 + (j - 5) * 0.64) + 0.319 * rnd(),
        z + rnd() * 0.31,
      ).applyAxisAngle(V(0, 1, 0), (i * PI) / 4)
      let shade = [0x352c31, 0x181c24, 0x57372d, 0x434955, 0x483839, 0x685443][Math.floor(rnd() * 6)]
      fan(
        q.clone().add(V(0, -0.821, 0)),
        q,
        0.177,
        0.262,
        [0x212431, 0x1a2130, 0x171c2a, 0x181e27, 0x353e4c, 0x151822, 0x443137][Math.floor(rnd() * 7)],
      )
      fan(q, q.clone().add(V(0.05 * rnd(), 0.249, 0)), 0.137, 0.099, shade)
      if (rnd() > 0.63)
        for (let s of [-1, 1])
          fan(q, q.clone().add(V(s * (0.143 + 0.37 * rnd()), 0.66 * rnd(), 0.11)), 0.09, 0.051, shade)
      if (rnd() < 0.028) flashes.push(glow(scene, q.x, q.y + 0.24, q.z, 1, 1, 0xc1eaff, 0.5))
    }
  }
}
let geo = new T.BufferGeometry()
geo.setAttribute('position', new T.Float32BufferAttribute(people, 3))
geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
mesh(crowd, geo, flat(0xffffff, 1, { vertexColors: true, side: T.DoubleSide }), 0, 0, 0, false)
weld(structure, false)
const particles = new T.BufferGeometry()
let dust = []
for (let i = 0; i < 700; i++) dust.push((rnd() - 0.5) * 24, rnd() * 9, (rnd() - 0.5) * 24)
particles.setAttribute('position', new T.Float32BufferAttribute(dust, 3))
let specks = new T.Points(
  particles,
  new T.PointsMaterial({
    size: 0.018,
    color: 0xffecce,
    transparent: true,
    opacity: 0.39,
    depthWrite: false,
  }),
)
scene.add(specks)
let sun = new T.DirectionalLight(0xffeddd, 2.32)
sun.position.set(5, 11, 3)
scene.add(sun)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.2, far: 28 })
sun.shadow.bias = -0.00021
sun.shadow.normalBias = 0.021
let back = new T.DirectionalLight(0xb3daff, 2.65)
back.position.set(3, 4, -6)
scene.add(back)
let kicker = new T.DirectionalLight(0xff8e51, 2.32)
kicker.position.set(-5, 1, -3)
scene.add(kicker)
let focus = new T.PointLight(0xf3faff, 54, 14, 2)
focus.position.set(0, 6.8, 0.61)
scene.add(focus)
export function updateArena(t, cam, display) {
  for (let { g, x, z } of fences) g.visible = cam.x * x + cam.z * z > -7.54
  for (let i = 0; i < flashes.length; i++) {
    let f = flashes[i],
      r = sin(t * 3.11 + i * 391.51) * cos(i * 61.9 + 1.64 * t)
    f.visible = r > 0.921
    f.material.opacity = (r - 0.921) * 12.6
  }
  specks.rotation.y = t * 0.035
  back.intensity = display ? 4.13 : 2.18
  sun.intensity = display ? 2.48 : 2.02
  kicker.intensity = display ? 3.31 : 0.62
  focus.intensity = display ? 18 : 43
}
// A short-focus background pass. Bright samples receive extra weight to model lens bokeh.
const background = group(scene),
  foreground = group(scene)
foreground.add(floor, ...fences.map((f) => f.g))
for (let child of [...scene.children]) {
  if (child !== background && child !== foreground && !child.isLight) background.add(child)
}
let target = new T.WebGLRenderTarget(640, 360, { type: T.HalfFloatType })
const lens = new T.ShaderMaterial({
  uniforms: { frame: { value: target.texture }, extent: { value: new T.Vector2() }, show: { value: 0 } },
  depthWrite: false,
  depthTest: false,
  vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy*2.,.999,1.);}`,
  fragmentShader: `
 uniform sampler2D frame;
 uniform vec2 extent;
 uniform float show;
 varying vec2 st;
 void main(){
  vec3 col=vec3(0.);
  float total=0.;
  vec2 d=vec2(1.,0.);
  for(int j=0;j<32;j++){
   float fi=float(j)/32.;
   vec3 s=texture2D(frame,st+extent*sqrt(fi)*d).rgb;
   float w=1.+min(3.,max(s.r,max(s.g,s.b)))*1.7;
   col+=min(s,vec3(4.))*w;
   total+=w;
   d=mat2(-.73737,.67549,-.67549,-.73737)*d;
  }
  col/=total;
  col*=mix(.61,.49,show)*vec3(.82,.91,1.);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,
})
let screen = plane(scene, lens, 0, 0, 0, 1, 1)
screen.frustumCulled = false
screen.renderOrder = -500
import { renderer, camera } from './core.js'
export function draw(display, actors) {
  let aspect = camera.aspect
  const low = display ? 201 : 364
  target.setSize(Math.ceil(low * aspect), low)
  let blur = display ? 0.023 : 0.0042
  lens.uniforms.extent.value.set(blur / aspect, blur)
  lens.uniforms.show.value = display ? 1 : 0
  screen.visible = false
  background.visible = true
  foreground.visible = display
  actors.visible = false
  renderer.shadowMap.autoUpdate = false
  // As the camera backs through the gallery, clip nearby advertising panels
  // in the background pass only. Restore the lens before drawing the fighters.
  const normalNear = camera.near
  camera.near = display ? normalNear : Math.max(normalNear, camera.position.length() - 8.19)
  camera.updateProjectionMatrix()
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.setRenderTarget(null)
  camera.near = normalNear
  camera.updateProjectionMatrix()
  screen.visible = true
  background.visible = false
  foreground.visible = !display
  actors.visible = true
  renderer.shadowMap.autoUpdate = true
  renderer.render(scene, camera)
}
