import { V, PI, TAU, abs, sin, cos, clamp, max, min, mix, atan2, smooth, exp } from './math.js'
import { launch, fly, canConnect, range } from './flight.js'
import { ult, inflict, updateStates, grant } from './conditions.js'
export const TIME = 75,
  ARENA = 6.11
const roll = (lo, hi) => mix(lo, hi, Math.random())
const idle = () => ({ x: 0, z: 0, block: false, fire: [false, false], dodge: false, special: false })
const forward = (f) => V(sin(f.yaw), 0, cos(f.yaw))
const right = (f) => V(-cos(f.yaw), 0, sin(f.yaw))
function aim(f, o) {
  let v = o.pos.clone().sub(f.pos)
  f.yaw = atan2(v.x, v.z)
}
const stat = () => ({ dealt: 0, hit: 0, thrown: 0, best: 0, guard: 0, parry: 0, dodges: 0 })
const arm = () => ({ sway: 0, swaySpeed: 0, tip: V(), phase: 'idle', reach: 0, super: false })
export function make(blue, model) {
  let cfg = model.k
  return {
    blue,
    model,
    cfg,
    id: cfg.id,
    pos: V(0, 0, blue ? -3.48 : 3.48),
    yaw: blue ? 0 : PI,
    velocity: V(),
    kick: V(),
    dodgeDir: V(),
    dashSide: 0,
    dashFront: 0,
    air: 0,
    airTime: 0,
    airDuration: 0,
    airSide: 0,
    airFront: 0,
    leap: V(),
    land: 0,
    status: {},
    disabled: 0,
    walk: 0,
    step: 0,
    forward: 0,
    strafe: 0,
    stun: 0,
    guard: 0,
    blocking: false,
    guardKick: 0,
    guardAge: 0,
    guardDelay: 0,
    arms: [arm(), arm()],
    attack: null,
    last: 0,
    buffer: [0, 0],
    burst: 0,
    sequence: [],
    combo: 0,
    chain: 0,
    boost: 0,
    attackAge: 5,
    dash: 0,
    dodgeTime: 0,
    dodgeCD: 0,
    repeat: 0,
    charges: cfg.id === 2 ? 2 : 1,
    riposte: 0,
    hurt: 0,
    hitLift: 0,
    hitLife: 0,
    hitStrength: 0,
    hitSide: 1,
    fall: 0,
    hp: cfg.hp,
    energy: 0,
    shield: 100,
    ai: {
      timer: roll(0.32, 0.71),
      side: 1,
      move: 0,
      guard: 0,
      think: 0,
      respond: 0,
      motion: 0.25,
      push: 0.72,
      pressure: 0,
      chain: 0,
    },
  }
}

function target(f, o) {
  const a = f.attack
  let spot = o.pos
    .clone()
    .addScaledVector(
      forward(o),
      (o.blocking ? [1.048, 1.101, 1.083, 1.39][o.id] : [0.792, 0.688, 0.872, 1.205][o.id]) *
        o.cfg.height,
    )
  spot.y =
    ([0.136, -0.119, -0.174, -0.225][o.id] +
      (a.kind === 'hook' ? 2.429 : a.kind === 'jab' ? 2.386 : a.kind === 'upper' ? 2.175 : 2.31)) *
      o.cfg.height -
    0.17 * o.guard -
    0.12 * o.dash +
    o.air
  spot.addScaledVector(right(f), -a.side * 0.126)
  return spot
}
export class Match {
  constructor(red, blue, level, training, event = () => {}) {
    Object.assign(this, {
      models: [red, blue],
      level,
      training,
      event,
      wins: [0, 0],
      stats: [stat(), stat()],
      round: 0,
      active: false,
    })
    this.start()
  }
  start() {
    this.players = this.models.map((m, i) => make(!!i, m))
    ;[this.p, this.cpu] = this.players
    this.round++
    this.time = TIME
    this.elapsed = 0
    this.reason = ''
    this.winner = -1
    this.heal = 0
    if (this.training) this.p.energy = 100
  }
  ai(dt) {
    const { cpu: f, p: o, level: n } = this,
      a = f.ai,
      c = idle()
    if (this.training && !this.active) return c
    const dist = f.pos.distanceTo(o.pos)
    for (let k of ['timer', 'move', 'guard', 'think']) a[k] -= dt
    a.pressure = max(0, a.pressure - dt * 0.73)
    if (a.move <= 0) {
      a.move = roll(0.43, 1.21)
      if (Math.random() < 0.65) a.side *= -1
      a.motion = roll(0.13, 0.67) * (f.id === 2 ? 1.36 : 1)
      a.push = roll(-0.58, 0.56) + (f.id === 3 ? 0.31 : 0)
    }
    c.x = a.motion * a.side
    c.z = dist > 7.46 ? 0.92 : dist < (f.id === 3 ? 3.45 : 5.16) ? -0.86 : a.push * 0.64
    if (a.respond > 0) {
      a.respond = max(0, a.respond - dt)
      if (a.respond <= 0 && a.think <= 0 && !f.stun) {
        a.think = roll(0.42, 0.79)
        if (
          f.charges > 0 &&
          !f.repeat &&
          (Math.random() < (f.id === 2 ? 0.77 : f.id === 1 ? 0.26 : 0.48) || o.boost || f.shield < 27)
        ) {
          c.jump = Math.random() < (f.id === 1 ? 0.56 : 0.27)
          c.dodge = !c.jump || Math.random() < 0.46
          c.x = a.side = f.pos.dot(right(f)) > 0 ? -1 : 1
          c.z = -0.3
          a.timer = min(a.timer, 0.159)
        } else if (!f.attack || f.attack.phase === 'back') {
          a.guard = roll(0.26, 0.43)
          a.timer = min(a.timer, 0.32)
        }
      }
    }
    if (a.guard > 0 && !c.dodge) {
      c.block = true
      return c
    }
    if (!f.attack && !f.dash && !f.stun && a.timer <= 0 && a.respond <= 0) {
      if (n > 0 && dist > range(f) + 0.29 && f.energy < 100) {
        c.z = 1
        return c
      }
      if (f.energy >= 100 && Math.random() < 0.86) c.special = true
      else {
        let index =
          a.chain > 0 || Math.random() < 0.41
            ? 1 - f.last
            : Math.random() < (f.id === 3 ? 0.78 : 0.54)
              ? 0
              : 1
        c.fire[f.status.broken ? 1 - f.disabled : index] = true
      }
      if (a.chain === 0 && Math.random() < [0.37, 0.72, 0.85][n]) a.chain = Math.random() < 0.56 ? 2 : 1
      else a.chain = max(0, a.chain - 1)
      if (a.chain > 0) a.timer = 0.135
      else
        a.timer = roll(
          ...[
            [1.21, 1.97],
            [0.87, 1.34],
            [0.52, 0.88],
          ][n],
        )
    }
    return c
  }
  gain(f, n) {
    let e = f.energy
    f.energy = min(100, e + n)
    if (!f.blue && e < 100 && f.energy >= 100) this.event('ready', f)
  }
  jump(f, dir) {
    f.leap.copy(f.dodgeTime ? f.dodgeDir : dir)
    f.airSide = f.leap.dot(right(f))
    f.airFront = f.leap.dot(forward(f))
    f.airTime = 0
    f.airDuration = [0.682, 0.795, 0.651, 0.625][f.id]
    this.event('jump', f)
  }
  motion(f, o, c, dt) {
    for (let k of [
      'stun',
      'guardDelay',
      'riposte',
      'boost',
      'chain',
      'repeat',
      'dodgeTime',
      'dodgeCD',
      'burst',
      'hitLife',
    ])
      f[k] = max(0, f[k] - dt)
    if (f.returning) {
      let old = f.returning
      old.timer += dt
      if (old.timer - dt < old.duration * 0.78 && old.timer >= old.duration * 0.78)
        f.arms[old.j].swaySpeed += old.heavy ? 3.46 : 2.55
      if (f.returning.timer >= f.returning.duration) f.returning = null
    }
    for (let hand of f.arms) {
      hand.swaySpeed += (-248 * hand.sway - 14.8 * hand.swaySpeed) * dt
      hand.sway += hand.swaySpeed * dt
    }
    f.attackAge += dt
    if (!f.chain) f.combo = 0
    if (!f.dodgeCD && f.charges < (f.id === 2 ? 2 : 1)) {
      f.charges++
      if (f.charges < 2 && f.id === 2) f.dodgeCD = f.cfg.cd
    }
    const age = 1 - f.hitLife / 0.374
    f.guardKick *= Math.exp(-dt * 11)
    f.hurt =
      f.hitLife > 0
        ? f.hitStrength * (0.28 + 0.72 * (1 - Math.exp(-age * 19))) * (1 - smooth((age - 0.1) / 0.9))
        : 0
    let norm = max(1, Math.hypot(c.x, c.z)),
      x = c.x / norm,
      z = c.z / norm
    let dir = right(f).multiplyScalar(x).addScaledVector(forward(f), z)
    if (c.dodge && f.charges && !f.repeat && !f.stun && (!f.attack || f.attack.phase === 'back')) {
      if (f.attack) f.attack.duration = min(f.attack.duration, f.attack.timer + 0.032)
      if (dir.length() < 0.1) dir = right(f).multiplyScalar(f.pos.dot(right(f)) > 0 ? -1 : 1)
      f.dashSide = dir.dot(right(f))
      f.dashFront = dir.dot(forward(f))
      f.dodgeDir.copy(dir.normalize())
      f.charges--
      f.dodgeCD = f.dodgeCD || f.cfg.cd
      f.dodgeTime = 0.273
      f.repeat = 0.244
      f.sequence = []
      if (f.airDuration) {
        f.leap.copy(f.dodgeDir)
        f.airSide = f.dashSide
        f.airFront = f.dashFront
      }
      this.event('dash', f)
    }
    f.dash = sin((f.dodgeTime / 0.273) * PI)
    f.dashSide = f.dodgeDir.dot(right(f))
    f.dashFront = f.dodgeDir.dot(forward(f))
    f.airSide = f.leap.dot(right(f))
    f.airFront = f.leap.dot(forward(f))
    f.land = max(0, f.land - dt)
    if (c.jump && !f.airDuration && !f.land && !f.stun && !f.attack?.ram) {
      this.jump(f, dir)
    }
    if (f.airDuration) {
      f.airTime += dt
      const u = clamp(f.airTime / f.airDuration)
      f.air = 4 * u * (1 - u) * [1.47, 1.73, 1.66, 1.22][f.id]
      if (u >= 1) {
        f.airTime = 0
        f.airDuration = 0
        f.air = 0
        f.land = 0.131
        for (let hand of f.arms) hand.swaySpeed -= 2.62
        this.event('land', f)
      }
    }
    const wantsBlock = c.block && !f.attack && !f.dodgeTime && !f.stun && f.shield > 0
    if (wantsBlock && !f.blocking) {
      f.guardAge = 0
      this.event('cover', f)
    }
    f.blocking = wantsBlock
    f.guardAge += dt
    f.guard = mix(f.guard, wantsBlock ? 1 : 0, exp(dt, 27))
    if (!wantsBlock && !f.guardDelay) f.shield = min(100, f.shield + dt * (f.id === 1 ? 38 : 27))
    const speed =
      f.cfg.speed *
      (f.status.speed ? 1.34 : 1) *
      (f.stun ? 0.22 : f.attack ? 0.99 : f.blocking ? 1.175 : f.blue ? 2.39 : 3.77)
    if (f.airDuration) dir.lerp(f.leap, 0.83)
    f.velocity.lerp(dir.multiplyScalar(speed), exp(dt, 17))
    f.pos
      .addScaledVector(f.velocity, dt)
      .addScaledVector(f.kick, dt)
      .addScaledVector(f.dodgeDir, dt * f.dash * (f.id === 2 ? 11.6 : 9.49))
    f.kick.multiplyScalar(Math.exp(-dt * 7.6))
    f.walk = mix(f.walk, clamp(f.velocity.length() * 0.39 + f.dash * 0.74), exp(dt, 17))
    f.step += dt * (4.36 + f.walk * 11.49)
    f.strafe = mix(f.strafe, x, exp(dt, 15))
    f.forward = mix(f.forward, z, exp(dt, 15))
  }
  queue(f, o, c, dt) {
    for (let j = 0; j < 2; j++) f.buffer[j] = c.fire[j] ? 0.202 : max(0, f.buffer[j] - dt)
    if (c.special && f.energy >= 100) f.burst = 0.94
    if (f.blocking || f.stun || f.dodgeTime > 0.086 || !f.hp) return
    // The other arm can wind up while the connected fist is still coming home.
    if (f.attack) {
      const old = f.attack,
        next = 1 - old.j
      if (
        old.phase !== 'back' ||
        !old.connected ||
        old.super ||
        old.ram ||
        old.timer < 0.069 ||
        !f.buffer[next] ||
        f.burst ||
        c.block ||
        (f.status.broken && f.disabled === next)
      )
        return
      f.returning = old
      f.attack = null
    }
    if (f.burst) {
      f.burst = 0
      f.energy = 0
      f.boost = 0.98
      ult(f)
      if (f.id === 1 && !f.airDuration) this.jump(f, forward(f).multiplyScalar(0.245))
      f.sequence = [
        ['cross', 'hook', 'upper'],
        ['upper', 'hook'],
        ['jab', 'cross', 'jab', 'upper'],
        ['hook'],
      ][f.id].slice()
      this.event('special', f)
    }
    let special = !!f.sequence.length
    if (!special && !f.buffer.some((n) => n > 0)) return
    let j = special ? 1 - f.last : f.buffer[1 - f.last] ? 1 - f.last : f.last
    if (f.status.broken && j === f.disabled) {
      j = 1 - j
      if (!special && !f.buffer[j]) return
    }
    let lion = f.id === 0 && f.combo % 3 === 2
    let kind = special ? f.sequence.shift() : lion ? 'hook' : f.riposte ? 'upper' : j ? 'jab' : 'cross'
    let fin = special && !f.sequence.length,
      heavy = kind !== 'jab' && (fin || !special)
    let duration = (f.blue ? [0.281, 0.179, 0.13][this.level] : 0.073) + (heavy ? 0.065 : 0.012)
    duration /= f.cfg.tempo * (f.status.speed ? 1.32 : 1)
    if (f.id === 3 && heavy) duration += 0.043
    if (special) duration = f.boost > 0.96 ? (f.blue ? 0.327 : 0.228) : 0.048
    let riposte = !!f.riposte
    if (riposte && !special) duration *= 0.61
    let far = f.pos.distanceTo(o.pos) - range(f) - 0.72
    f.attack = {
      phase: 'load',
      j,
      side: 2 * j - 1,
      kind,
      super: special,
      fin,
      heavy,
      riposte,
      connected: false,
      timer: 0,
      duration: duration + clamp(far * 0.051, 0, 0.182),
      target: o.pos.clone(),
      lunge: 0,
    }
    f.last = j
    f.buffer[j] = 0
    f.riposte = 0
    f.attackAge = 0
    f.attack.target.copy(target(f, o))
    this.stats[+f.blue].thrown++
    if (!f.blue) {
      let a = o.ai
      a.pressure = min(3, a.pressure + 0.53)
      let chance = [0.13, 0.36, 0.61][this.level] + a.pressure * [0.046, 0.107, 0.16][this.level]
      if (a.respond <= 0 && Math.random() < chance)
        a.respond = max(
          0.06,
          f.attack.duration +
            roll(0.026, 0.146) +
            0.017 * f.pos.distanceTo(o.pos) -
            [0, 0.046, 0.072][this.level],
        )
    }
  }
  back(f, delay = 0) {
    let a = f.attack
    if (!a) return
    a.unwindOrigin = clamp(a.timer / a.duration)
    if (!a.ram) this.event('reel', f, { heavy: a.heavy, connected: a.connected })
    a.phase = 'back'
    if (a.tip) a.target.copy(a.tip)
    a.timer = 0
    a.duration =
      (a.super && !a.fin ? 0.138 : a.kind === 'jab' ? 0.22 : a.fin ? 0.366 : 0.28) /
        (f.cfg.tempo * (f.status.speed ? 1.25 : 1)) +
      delay
  }
  action(f, o, c, dt) {
    let a = f.attack
    if (!a) return
    a.timer += dt
    let u = clamp(a.timer / a.duration)
    if (a.phase === 'load') {
      if (u >= 1) {
        launch(f, o, target(f, o))
        this.event('swing', f, a)
      }
    } else if (a.phase === 'out') {
      fly(f, o, target(f, o), c, dt)
    } else {
      if (a.timer - dt < a.duration * 0.78 && u >= 0.78)
        f.arms[a.j].swaySpeed += (a.heavy ? 3.46 : 2.55) * (a.connected ? 1 : -0.81)
      if (u >= 1) f.attack = null
    }
  }
  contact(f, o) {
    let a = f.attack
    if (!a || a.phase !== 'out' || this.reason) return
    let u = a.timer / a.duration
    if (u < 0.75) return
    if (o.hp && canConnect(f, o, target(f, o))) {
      if (o.status.immune) {
        this.event('immune', o, { point: a.tip.clone() })
        this.back(f, 0.083)
        return
      }
      a.target.copy(a.tip)
      a.connected = true
      this.hit(f, o, a)
    } else if (u >= 1) {
      if (o.dodgeTime || o.repeat || o.air > 0.42) {
        this.stats[+o.blue].dodges++
        this.gain(o, 10)
        o.riposte = max(o.riposte, 0.58)
        this.event('miss', o, { point: a.tip.clone() })
      }
      this.back(f, 0.104)
    }
  }
  hit(f, o, a) {
    let stats = this.stats[+f.blue],
      def = this.stats[+o.blue],
      point = a.target.clone(),
      dir = forward(f)
    let pressure = a.super ? 110 : f.id === 3 && !a.j ? 68 : a.heavy ? 34 : 21
    let parry = o.blocking && o.guardAge < (o.id === 1 ? 0.211 : 0.142) && !a.super
    let broken = o.blocking && !parry && o.shield <= pressure
    if (o.blocking && !broken) {
      this.back(f, parry ? 0.223 : 0.067)
      o.shield = parry ? min(100, o.shield + 9) : o.shield - pressure
      o.guardDelay = 0.93
      def.guard++
      this.gain(o, parry ? 23 : 8)
      o.guardKick = parry ? 0.43 : 1
      if (o.id === 1) o.riposte = 1.27
      if (parry) {
        def.parry++
        o.riposte = max(o.riposte, 0.721)
        if (!f.status.armor) f.stun = max(f.stun, 0.274)
        f.kick.addScaledVector(dir, f.status.immune ? 0 : f.status.armor ? -0.145 : -3.24)
      }
      o.kick.addScaledVector(dir, (parry ? 0.713 : 2.64) * (o.status.armor ? 0.045 : 1))
      this.event(parry ? 'parry' : 'block', o, { point })
      return
    }
    if (broken) {
      o.shield = 0
      o.guardDelay = 1.41
      o.blocking = false
      if (!o.status.armor) o.stun = 0.551
      if (f.id === 3) grant(o, 'broken', 2.2)
    }
    let counter = !!o.attack && o.attack.phase !== 'back' && !a.super
    let resist =
      !!o.status.armor || (o.id === 3 && o.attack?.heavy && o.attack.phase === 'out' && counter)
    let base = a.super
      ? [[16, 9, 9], [20, 13], [13, 7, 6, 5], [36]][f.id][f.sequence.length]
      : a.kind === 'hook'
        ? 17
        : a.kind === 'jab'
          ? 7
          : 11
    let amount = a.super
      ? base
      : base *
        f.cfg.power *
        (a.riposte ? (f.id === 1 ? 1.5 : 1.26) : counter ? 1.19 : 1) *
        (resist ? 0.75 : 1)
    let damage = Math.round(
      amount *
        (f.status.fury && !a.super ? 1.25 : 1) *
        (o.status.armor && a.super ? 0.75 : 1) *
        (f.blue ? [0.76, 0.95, 1.073][this.level] : 1),
    )
    stats.hit++
    stats.dealt += min(o.hp, damage)
    o.hp = max(0, o.hp - damage)
    o.hitLift = a.kind === 'upper' ? 1 : 0
    o.hitLife = 0.374
    o.hitStrength = clamp(0.33 + damage * 0.04, 0.53, 1.22) * (resist ? 0.18 : 1)
    o.hurt = o.hitStrength * 0.28
    o.hitSide = a.side
    let interrupt =
      !!o.attack && counter && !resist && o.attack.phase === 'load' && !o.attack.super && a.heavy
    if (interrupt) {
      o.attack = null
      o.sequence = []
    }
    o.stun = max(o.stun, resist ? 0 : a.heavy ? 0.201 : 0.097)
    o.kick.addScaledVector(
      dir,
      (a.fin ? 11.6 : a.super ? 1.76 : a.heavy ? 5.38 : 2.97) * (resist ? 0.045 : 1),
    )
    f.combo++
    inflict(f, o, a)
    f.chain = 1.28
    stats.best = max(stats.best, f.combo)
    o.combo = 0
    if (!a.super) this.gain(f, 12 + damage * 0.32)
    this.gain(o, 7 + damage * 0.35)
    this.event(broken ? 'break' : counter ? 'counter' : 'hit', o, {
      point,
      damage,
      striker: f.id,
      heavy: a.heavy,
      super: a.super,
      fin: a.fin,
      side: a.side,
      combo: f.combo,
      skill: a.super
        ? ''
        : a.riposte
          ? f.id === 1
            ? '回风翼'
            : '闪身反击'
          : a.kind === 'hook'
            ? '双辫流火'
            : f.id === 3 && a.heavy
              ? '犄角冲顶'
              : '',
    })
    this.back(f)
    if (!o.hp) this.knockout(f, o)
  }
  knockout(f, o) {
    if (this.training) {
      this.heal = 0.91
      o.stun = 1
      o.attack = null
      f.sequence = []
    } else {
      o.attack = null
      o.sequence = []
      this.end(+f.blue, 'K.O.')
    }
  }
  end(winner, reason) {
    this.winner = winner
    this.reason = reason
    if (winner >= 0) this.wins[winner]++
    this.event('end', this.players[winner], { reason })
  }
  tick(dt, c) {
    if (this.reason) return
    this.elapsed += dt
    let { p, cpu: q } = this,
      d = this.ai(dt)
    updateStates(this, p, q, dt)
    if (this.reason) return
    updateStates(this, q, p, dt)
    if (this.reason) return
    aim(p, q)
    aim(q, p)
    this.motion(p, q, c, dt)
    this.motion(q, p, d, dt)
    this.queue(p, q, c, dt)
    this.queue(q, p, d, dt)
    this.action(p, q, c, dt)
    this.action(q, p, d, dt)
    for (let j = 0; j < 3; j++) {
      let v = q.pos.clone().sub(p.pos),
        length = v.length(),
        gap = 1.133 * (p.cfg.height + q.cfg.height) - length
      if (gap > 0) {
        v.normalize()
        p.pos.addScaledVector(v, -gap * 0.5)
        q.pos.addScaledVector(v, gap * 0.5)
      }
      p.pos.clampLength(0, ARENA)
      q.pos.clampLength(0, ARENA)
    }
    aim(p, q)
    aim(q, p)
    let a = p.attack,
      b = q.attack
    if (
      a?.phase === 'out' &&
      b?.phase === 'out' &&
      min(a.timer / a.duration, b.timer / b.duration) > 0.16 &&
      a.tip.distanceTo(b.tip) < 0.775
    ) {
      if (!a.super || b.super) this.back(p, 0.115)
      if (!b.super || a.super) this.back(q, 0.115)
      p.kick.addScaledVector(forward(p), p.status.immune ? 0 : p.status.armor ? -0.109 : -2.41)
      q.kick.addScaledVector(forward(q), q.status.immune ? 0 : q.status.armor ? -0.109 : -2.41)
      this.event('clash', p, {
        point: a.tip.clone().lerp(b.tip, 0.5),
      })
    }
    this.contact(p, q)
    this.contact(q, p)
    if (this.training) {
      this.gain(p, dt * 11)
      if (this.heal > 0) {
        this.heal -= dt
        if (this.heal <= 0)
          for (let f of this.players) {
            f.hp = f.cfg.hp
            f.status = {}
            f.attack = null
            f.returning = null
            f.sequence = []
            f.stun = 0
            f.combo = 0
            f.chain = 0
          }
      }
    } else if (!this.reason) {
      this.time = max(0, this.time - dt)
      if (!this.time) this.end(p.hp === q.hp ? -1 : p.hp > q.hp ? 0 : 1, 'TIME')
    }
  }
}
