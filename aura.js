import { T, V, TAU, sin, cos, min, max, clamp, group, mesh, glow } from './core.js'
const additive = { depthWrite: false, transparent: true, blending: T.AdditiveBlending }
const shader = (vertexShader, fragmentShader) =>
  new T.ShaderMaterial({
    ...additive,
    uniforms: {
      clock: { value: 0 },
      tint: { value: new T.Color() },
      intensity: { value: 0 },
      kind: { value: 0 },
    },
    vertexShader,
    fragmentShader: 'uniform vec3 tint;uniform float intensity,clock,kind;\n' + fragmentShader,
  })
const pass = `varying vec2 st;varying float rim;
void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 st=uv*2.-1.;rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
 gl_Position=projectionMatrix*p;
}`
function paint(obj, t, color, alpha, style = 0) {
  obj.visible = alpha > 0.004
  if (!obj.visible) return
  let m = obj.material.uniforms
  m.clock.value = t
  m.tint.value.set(color)
  m.intensity.value = alpha
  m.kind.value = style
}
// Each effect is attached to its fighter. All the point trajectories are evaluated on the GPU.
function wisps(parent) {
  let geo = new T.BufferGeometry(),
    data = []
  for (let j = 0; j < 104; j++) data.push((j * 0.618) % 1, (j * 0.347) % 1, (j * 0.059) % 1)
  geo.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  let sh = shader(
    `uniform float clock,kind; varying float fade;
 void main(){
  float u=fract(clock*(.76+position.z*.39)+position.z);
  float a=6.283*position.x+u*3.2+clock;
  float r=.55+position.y*.52+.21*sin(u*6.);
  vec3 p=vec3(r*sin(a),.13+u*2.71,r*cos(a));
  if(kind==2.)p.y=.09+.77*u;
  if(kind==3.)p=vec3(r*sin(a),u*1.2-.34,r*cos(a))*.495;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  fade=sin(u*3.14159);
  gl_PointSize=clamp((kind==0.?174.:110.)*(.36+.74*position.y)*fade/(-mv.z),1.,64.);
 }`,
    `varying float fade;
 void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  float d=length(uv);
  float a=kind==0.? (.34*exp(-d*d*3.)+.67*exp(-abs(d-.53)*29.)) :
   (exp(-abs(uv.x+uv.y*.23)*9.-abs(uv.y)*2.4)+.16*exp(-d*4.));
  gl_FragColor=vec4(tint+vec3(.11),intensity*a*fade*(1.-smoothstep(.67,.96,d)));
 }`,
  )
  let v = new T.Points(geo, sh)
  v.frustumCulled = false
  parent.add(v)
  return v
}
function field(parent) {
  return mesh(
    parent,
    new T.SphereGeometry(1, 40, 24),
    shader(
      pass,
      `
 varying vec2 st;varying float rim;
 void main(){
  vec2 p=st*vec2(13.,6.);
  vec2 cell=vec2(1.,1.732);
  vec2 u=mod(p,cell)-.5*cell,v=mod(p+.5*cell,cell)-.5*cell;
  vec2 h=abs(dot(u,u)<dot(v,v)?u:v);
  float grid=max(h.x,dot(h,vec2(.5,.866)));
  float brush=.17+.56*pow(max(0.,sin(st.y*6.-clock*6.)),5.);
  float k=pow(rim,1.79)+brush*(.07+.33*smoothstep(.45,.491,grid));
  gl_FragColor=vec4(tint+vec3(.13),k*intensity);
 }`,
    ),
    0,
    0,
    0,
    false,
  )
}
function seal(parent) {
  let m = mesh(
    parent,
    new T.PlaneGeometry(4.59, 4.59),
    shader(
      pass,
      `
 varying vec2 st;
 float line(float r,float k){return 1.-smoothstep(.001,.012,abs(r-k));}
 void main(){
  float r=length(st),a=atan(st.y,st.x);
  float wheel=sin(a*4.+clock*6.);
  float sig=line(r,.67)*.62+line(r,.694)*.33+line(r,.5)*.3;
  sig+=smoothstep(.46,.52,r)*(1.-smoothstep(.56,.574,r))*step(.47,wheel);
  sig+=line(r,.83)*smoothstep(.15,.92,sin(3.*a-clock*4.));
  sig+=smoothstep(.598,.622,r)*(1.-smoothstep(.625,.649,r))*step(.82,sin(54.*a-clock*4.));
  sig+=.21*exp(-12.*abs(.54-r));
  gl_FragColor=vec4(tint+.17,sig*intensity);
 }`,
    ),
    0,
    0.033,
    0,
    false,
  )
  m.rotation.x = -Math.PI / 2
  return m
}
function bolts(parent) {
  let geo = new T.BufferGeometry(),
    a = new T.Float32BufferAttribute(new Float32Array(4 * 19 * 6), 3)
  geo.setAttribute('position', a)
  let obj = new T.LineSegments(geo, new T.LineBasicMaterial({ ...additive, color: 0x8beaff }))
  obj.frustumCulled = false
  parent.add(obj)
  return obj
}
function discharge(obj, t, start, end) {
  let arr = obj.geometry.attributes.position,
    phase = Math.floor(t * 23)
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 20; i++) {
      let u = i / 19,
        seed = i * 302 + j * 47 + phase * 81,
        a = (j * TAU) / 4 + u * 4.6 + phase * 0.073
      let r = 0.711 + sin(seed) * 0.213,
        x = r * sin(a),
        y = u * 2.96 + 0.173 * sin(43 * seed),
        z = r * cos(a)
      if (start) {
        let q = V().lerpVectors(start, end, u),
          k = sin(u * Math.PI) * 0.382
        x = q.x + sin(seed) * k
        y = q.y + cos(431 * seed) * k
        z = q.z + cos(12 * seed) * k
      }
      let n = j * 38 + 2 * i
      if (i > 0) arr.setXYZ(n - 1, x, y, z)
      if (i < 19) arr.setXYZ(n, x, y, z)
    }
  }
  arr.needsUpdate = true
}
export class Aura {
  constructor(parent) {
    this.root = group(parent)
    this.ground = seal(this.root)
    this.shell = field(this.root)
    this.particles = wisps(this.root)
    this.sparks = wisps(this.root)
    this.current = bolts(this.root)
    this.arc = bolts(this.root)
    this.source = glow(this.root, 0, 0, 0, 1, 1, 0xffffff)
    this.source.visible = false
  }
  update(f, t, end, warm = false) {
    this.root.position.copy(f.pos)
    this.root.visible = !end
    if (end) return
    let k = f.cfg,
      fx = f.status,
      a = f.attack,
      charge = a?.super,
      active = a?.phase === 'out',
      strong = charge ? 1 : clamp(f.boost * 2),
      top = f.air
    paint(
      this.ground,
      t,
      k.color,
      warm ? 1 : max(strong, 0.44 * clamp((fx.fury || fx.speed || fx.armor || 0) * 2)),
    )
    this.ground.scale.setScalar(0.76 + 0.27 * strong + 0.037 * sin(t * 9))
    this.shell.position.set(0, 1.56 * k.height + top, 0)
    this.shell.scale.set(1.23, 1.77 * k.height, 1.35)
    let alpha = fx.armor ? min(0.7, fx.armor * 2) : fx.immune ? min(0.84, fx.immune * 4) : f.guard * 0.32
    paint(this.shell, t, fx.armor ? 0xffbb47 : fx.immune ? 0x59ffba : 0x7fd9ff, warm ? 1 : alpha)
    this.particles.position.y = top
    paint(
      this.particles,
      t,
      fx.poison ? 0x9bff35 : fx.burn ? 0xff5a11 : fx.speed ? 0xcb8cff : k.color,
      warm ? 1 : clamp((fx.poison || fx.burn || fx.speed || fx.fury || 0) * 3),
      fx.poison ? 0 : fx.speed ? 2 : 1,
    )
    let fault = f.arms[f.disabled].tip.clone().sub(f.pos)
    this.sparks.position.copy(fault)
    paint(this.sparks, t, 0xff5625, warm ? 1 : clamp((fx.broken || 0) * 4), 3)
    this.current.position.y = top
    this.current.visible = warm || !!fx.shock
    if (this.current.visible) discharge(this.current, t)
    this.arc.visible = warm || !!(charge && active && f.id === 2)
    if (this.arc.visible)
      discharge(this.arc, t, V(0, 3.03 + top, 0), a?.tip?.clone().sub(f.pos) || V(0, 1, 0))
    let src = this.source
    src.visible = !!(a && (charge || a.riposte || fx.fury) && a.phase !== 'back')
    if (src.visible) {
      src.position.copy(f.arms[a.j].tip).sub(f.pos)
      src.material.color.set(k.color)
      src.material.opacity = charge ? 0.68 : 0.32
      let r = (charge ? 2.4 : 1.38) + 0.29 * sin(30 * t)
      src.scale.set(r, r, 1)
    }
  }
}
