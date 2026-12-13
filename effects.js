import {
  T,
  V,
  TAU,
  sin,
  cos,
  min,
  max,
  clamp,
  group,
  flat,
  mesh,
  hoop,
  glow,
  plane,
  camera,
} from './core.js'
import { Aura } from './aura.js'
import { states } from './conditions.js'
import { Impact } from './burst.js'
import { roster } from './roster.js'
const white = 0xfff8c9,
  orange = 0xff5a11,
  ice = 0x5eefff
// Thin fading ribbons trace the actual flight, including late steering corrections.
class Wake {
  constructor(parent, color) {
    this.track = []
    let geo = new T.BufferGeometry(),
      idx = [],
      uv = [],
      xyz = []
    for (let i = 0; i < 14; i++) {
      uv.push(i / 13, 0, i / 13, 1)
      xyz.push(0, 0, 0, 0, 0, 0)
      let n = i * 2
      if (i) idx.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setIndex(idx)
    this.xyz = geo.getAttribute('position')
    this.ribbon = mesh(
      parent,
      geo,
      new T.ShaderMaterial({
        uniforms: { hue: { value: new T.Color(color) }, power: { value: 0.4 } },
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform vec3 hue;uniform float power;varying vec2 v;
   void main(){
    float d=abs(v.y-.5)*2.;
    float rim=exp(-abs(d-.86)*56.)+.67*exp(-abs(d-.69)*72.);
    float a=(1.-v.x)*(1.-v.x)*power;
    gl_FragColor=vec4(hue+vec3(rim*.45),a*(.2+.6*d+rim));
   }`,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      0,
      0,
      0,
      false,
    )
    this.ribbon.frustumCulled = false
  }
  update(a, live, dt, color) {
    this.ribbon.material.uniforms.hue.value.set(color)
    let track = this.track
    for (let p of track) p.age += dt
    if (
      (live && a.phase === 'out' && a.reach > 0.12) ||
      (a.phase === 'back' && a.reach > 0.983 && track.length)
    ) {
      if (!track.length || track[0].point.distanceToSquared(a.tip) > 0.004)
        track.unshift({ point: a.tip.clone(), age: 0 })
      this.strong = a.super
    }
    while (track.length > 14 || track.at(-1)?.age > 0.181) track.pop()
    this.ribbon.visible = track.length > 1
    if (!this.ribbon.visible) return
    this.ribbon.material.uniforms.power.value =
      (this.strong ? 1.51 : 0.97) * (1 - clamp(track[0].age / 0.145))
    for (let j = 0; j < 14; j++) {
      let p = track[min(j, track.length - 1)].point,
        w =
          (this.strong ? 0.467 : 0.298) *
          (1 - (j / 13) ** 1.3) *
          (1 - clamp(track[min(j, track.length - 1)].age / 0.181) ** 3)
      this.xyz.setXYZ(j * 2, p.x, p.y - w, p.z)
      this.xyz.setXYZ(j * 2 + 1, p.x, p.y + w, p.z)
    }
    this.xyz.needsUpdate = true
  }
}
// Ballistic sparks are instanced into a single dynamic mesh.
export class Effects {
  constructor(actors) {
    this.root = group(actors)
    this.auras = [new Aura(this.root), new Aura(this.root)]
    this.burst = new Impact(this.root)
    this.sparks = []
    this.rings = []
    this.numbers = []
    this.punch = 0
    this.shake = 0
    this.freeze = 0
    this.flash = 0
    this.pool = new T.InstancedMesh(new T.BoxGeometry(), flat(0xffffff, 2.9), 310)
    this.pool.count = 0
    this.pool.frustumCulled = false
    this.root.add(this.pool)
    this.mat = new T.Object3D()
    this.wakes = [orange, orange, ice, ice].map((c) => new Wake(this.root, c))
    this.bulb = new T.PointLight(0xff873f, 0, 3.8)
    this.root.add(this.bulb)
    this.star = glow(this.root, 0, 0, 0, 1, 1, 0xffecab)
    this.star.visible = false
    this.marker = group(this.root)
    this.signal = flat(ice, 1.45, { depthWrite: false, transparent: true, opacity: 0.77 })
    for (let i = 0; i < 4; i++) {
      let ring = mesh(
        this.marker,
        new T.RingGeometry(1.012, 1.077, 28, 1, (TAU * i) / 4 + 0.19, 1.19),
        this.signal,
        0,
        0.015,
        0,
        false,
      )
      ring.rotation.x = -Math.PI / 2
    }
    this.vignette = document.querySelector('#impact')
  }
  clear() {
    this.pool.count =
      this.sparks.length =
      this.numbers.length =
      this.bulb.intensity =
      this.punch =
      this.shake =
      this.freeze =
      this.flash =
        0
    for (let w of this.wakes) {
      w.track = []
      w.ribbon.visible = false
    }
    this.star.visible = false
    this.vignette.style.opacity = 0
    this.burst.plane.visible = false
    for (let r of this.rings) r.visible = false
    document.querySelector('#floaters').replaceChildren()
  }
  ring(pos, col, scale, ground = false) {
    let ring = this.rings.find((x) => !x.visible)
    if (!ring) {
      ring = hoop(
        this.root,
        flat(white, 2, {
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
        0,
        0,
        0,
        1,
        0.022,
        'z',
        56,
      )
      ring.castShadow = false
      this.rings.push(ring)
    }
    ring.visible = true
    ring.age = 0
    ring.size = scale
    ring.position.copy(pos)
    if (ground) ring.rotation.set(-Math.PI / 2, 0, 0)
    else ring.lookAt(camera.position)
    ring.material.color.set(col).multiplyScalar(2.5)
  }
  spray(pos, col, count, speed, trail = false) {
    for (let i = 0; i < count; i++) {
      let a = Math.random() * TAU,
        r = Math.random() * speed,
        vel = V(sin(a) * r, (Math.random() - 0.28) * speed, cos(a) * r)
      let life = trail ? 0.116 + Math.random() * 0.084 : 0.144 + Math.random() * 0.29
      this.sparks.push({
        pos: pos.clone(),
        vel,
        life,
        max: life,
        width: trail ? 0.014 : 0.009 + Math.random() * 0.016,
        color: new T.Color(Math.random() < 0.35 ? white : col),
        trail,
      })
    }
    if (this.sparks.length > 310) this.sparks.splice(0, this.sparks.length - 310)
  }
  number(point, label, amount, color) {
    let last = this.numbers.at(-1)
    if (
      last &&
      last.age < 0.092 &&
      last.color === color &&
      last.point.distanceTo(point) < 2.33 &&
      last.label === label
    ) {
      if (amount)
        last.el.lastChild.textContent =
          '−' + (Number(last.el.lastChild.textContent.slice(1)) + Number(amount.slice(1)))
      return
    }
    let el = document.createElement('span')
    el.style.color = color
    if (label) {
      let b = document.createElement('b')
      b.textContent = label
      el.append(b)
    }
    if (amount) el.append(document.createTextNode(amount))
    document.querySelector('#floaters').append(el)
    this.numbers.push({
      el,
      color,
      label,
      age: 0,
      point: point.clone(),
      dx: this.numbers.length % 2 ? -0.82 : 0.82,
    })
  }
  trigger(name, f, data) {
    let col = f?.cfg.color || ice
    if (name === 'pulse') {
      let [title, color] = states[data.key]
      this.number(data.point, title, '−' + data.damage, color)
      this.spray(data.point, color, 10, 2.05)
      return
    }
    if (name === 'immune') {
      this.number(data.point, '免疫', '', '#9dffd6')
      this.ring(data.point, 0x7affe4, 1.35)
      return
    }
    if (name === 'jump' || name === 'land') {
      let p = f.pos.clone().add(V(0, 0.032, 0))
      this.ring(p, col, name === 'land' ? 1.73 : 1.16, true)
      this.spray(p, 0xfde3c0, name === 'jump' ? 11 : 23, 2.49)
      if (name === 'land' && f.id === 3) this.shake = max(this.shake, 0.054)
    }
    if (name === 'dash') {
      this.spray(f.pos.clone().add(V(0, 0.1, 0)), col, 19, 2.61)
      this.ring(f.pos.clone().add(V(0, 0.028, 0)), col, 1.24, true)
    }
    if (name === 'special') {
      this.ring(f.pos.clone().add(V(0, 0.029, 0)), col, 2, true)
      this.spray(f.pos.clone().add(V(0, 1.37, 0)), col, 55, 4.98)
    }
    if (!data?.point) return
    let p = data.point,
      amount = data.damage,
      force = data.heavy || data.fin,
      big = amount && !f.hp
    if (name === 'miss') {
      this.number(p, '闪避', '', '#bdffff')
      return
    }
    if (data.striker === 3 && (force || data.fin)) {
      let floor = p.clone()
      floor.y = 0.041
      this.ring(floor, 0xffd474, data.fin ? 4.12 : 2.14, true)
      this.spray(floor, 0x9cbfff, data.fin ? 67 : 29, 7.1)
    }
    let tint = amount
      ? data.super
        ? roster[data.striker].color
        : force
          ? 0xff6719
          : 0xffb540
      : name === 'parry'
        ? 0xffffff
        : ice
    this.burst.play(p, tint, force || name === 'parry', big || data.fin, data.super ? data.striker : -1)
    this.ring(p, tint, big || force ? 1.63 : amount ? 1.04 : 0.71)
    this.spray(p, tint, big ? 128 : force ? 72 : amount ? 41 : 22, force || big ? 10.45 : 6.18)
    this.shake = big ? 0.314 : force ? 0.198 : amount ? 0.109 : 0.048
    this.freeze = big
      ? 0.151
      : data.fin
        ? 0.131
        : force
          ? 0.093
          : amount
            ? 0.049
            : name === 'parry'
              ? 0.103
              : 0.034
    this.punch = max(this.punch, big ? 0.941 : data.fin ? 0.784 : force ? 0.512 : amount ? 0.252 : 0.082)
    this.bulb.color.set(tint)
    this.bulb.position.copy(p)
    this.bulb.intensity = big ? 21 : force ? 13 : 6.3
    this.star.position.copy(p)
    this.star.material.color.set(tint)
    this.star.visible = true
    let label =
      data.skill ||
      { break: '破防', counter: '反击', parry: '精准格挡', block: '格挡', clash: '对撞' }[name] ||
      (force && !data.super ? '重击' : '')
    this.number(
      p,
      label,
      amount ? '−' + amount : '',
      amount ? (f.blue ? '#fff2d9' : '#ff795a') : '#a2edff',
    )
    this.flash = amount ? (f.blue ? 0.26 : 0.72) : 0.28
    this.vignette.style.background =
      'radial-gradient(ellipse at center,transparent 38%,' +
      (amount ? (f.blue ? '#ffcd6e' : '#f22c14') : '#57d0f3') +
      ')'
  }
  update(dt, game, t, live) {
    this.burst.update(dt)
    game.players.forEach((f, i) => this.auras[i].update(f, t, !!game.reason, game.elapsed === undefined))
    for (let i = 0; i < 4; i++)
      this.wakes[i].update(game.players[i >> 1].arms[i % 2], live, dt, game.players[i >> 1].cfg.color)
    this.punch *= Math.exp(-dt * 5.24)
    this.shake *= Math.exp(-dt * 11.2)
    this.flash = max(0, this.flash - 2.73 * dt)
    this.vignette.style.opacity = this.flash
    this.bulb.intensity *= Math.exp(-dt * 23)
    if (this.star.visible) {
      let a = this.bulb.intensity * 0.34
      this.star.scale.set(min(2.78, a), min(2.1, a * 0.76), 1)
      this.star.material.opacity = min(0.78, a)
      if (a < 0.05) this.star.visible = false
    }
    for (let { arms, cfg } of game.players)
      for (let a of arms) {
        if (a.phase === 'out' && a.reach > 0.14 && live)
          this.spray(a.tip, cfg.color, a.super ? 8 : 2, 2.31, true)
      }
    for (let r of this.rings)
      if (r.visible) {
        r.age += dt
        let u = clamp(r.age / 0.235)
        r.scale.setScalar(0.16 + u * r.size)
        r.material.opacity = 0.89 * (1 - u) ** 2
        if (u >= 1) r.visible = false
      }
    this.sparks = this.sparks.filter((p) => (p.life -= dt) > 0)
    let up = V(0, 1, 0),
      i = 0
    for (let s of this.sparks) {
      s.pos.addScaledVector(s.vel, dt)
      s.vel.y -= 12 * dt
      let v = s.life / s.max,
        w = s.width * v
      this.mat.position.copy(s.pos)
      this.mat.scale.set(w, s.vel.length() * 0.035 * v + 0.052 * v, w)
      this.mat.quaternion.setFromUnitVectors(up, s.vel.clone().normalize())
      this.mat.updateMatrix()
      this.pool.setMatrixAt(i, this.mat.matrix)
      this.pool.setColorAt(i++, s.color)
    }
    this.pool.count = i
    this.pool.instanceMatrix.needsUpdate = true
    if (i) this.pool.instanceColor.needsUpdate = true
    this.marker.visible = !game.reason
    this.marker.position.copy(game.cpu.pos)
    this.marker.rotation.y = t * 0.57
    let warning =
      game.cpu.attack && (game.cpu.attack.phase === 'load' || game.cpu.attack.phase === 'out')
    this.signal.color.set(warning ? 0xff1803 : ice).multiplyScalar(warning ? 2 : 1.6)
    this.marker.scale.setScalar(warning ? 1.14 + 0.068 * sin(35 * t) : 1)
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      let n = this.numbers[i]
      n.age += dt
      let u = clamp(n.age / 0.61)
      if (u >= 1) {
        this.numbers.splice(i, 1)
        n.el.remove()
        continue
      }
      let p = n.point.clone().project(camera)
      let x = clamp(
        (1 + p.x) * innerWidth * 0.5 + n.dx * innerHeight * (0.141 + u * 0.067),
        innerWidth * 0.112,
        innerWidth * 0.888,
      )
      let y = max(innerHeight * 0.207, (1 - p.y) * innerHeight * 0.5 - (0.012 + 0.132 * u) * innerHeight)
      if (game.training && Math.abs(x - innerWidth * 0.5) < innerWidth * 0.083)
        y = max(y, innerHeight * 0.292)
      n.el.style.transform =
        'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + (1.24 - u * 0.38) + ')'
      n.el.style.opacity = clamp((1 - u) * 3)
    }
  }
}
