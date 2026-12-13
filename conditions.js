// Effect clocks use simulated time, so hit stop and pause never consume durations.
import { V } from './math.js'
export const states = {
  fury: ['烈焰', '#ffa549'],
  speed: ['疾速', '#efb1ff'],
  armor: ['霸体', '#ffc969'],
  immune: ['免疫', '#8bffed'],
  poison: ['中毒', '#a4ff72'],
  burn: ['灼烧', '#ff7937'],
  shock: ['电击', '#62deff'],
  broken: ['损坏', '#ff8c83'],
  riposte: ['反击', '#ffe286'],
}
export function grant(f, key, time) {
  if (f.status.immune && ['shock', 'poison', 'burn', 'broken'].includes(key)) return
  if (key === 'shock' && f.status.armor) return
  f.status[key] = Math.max(time, f.status[key] || 0)
  if (key === 'armor') {
    delete f.status.shock
    f.stun = 0
  }
  if (key === 'immune') {
    for (let debuff of ['shock', 'burn', 'poison', 'broken']) delete f.status[debuff]
    f.stun = 0
  }
  if (key === 'broken') f.disabled = f.attack?.j ?? f.last
  if (key === 'shock') {
    f.stun = Math.max(f.stun, time)
    f.dodgeTime = 0
    f.sequence = []
    if (f.attack?.phase === 'out') {
      f.attack.unwindOrigin = Math.min(1, f.attack.timer / f.attack.duration)
      f.attack.phase = 'back'
      f.attack.timer = 0
      f.attack.duration = 0.2
      f.attack.connected = false
    } else if (f.attack?.phase === 'load') f.attack = null
  }
}
export function ult(f) {
  let [buff, time] = [
    ['fury', 5],
    ['immune', 1.12],
    ['speed', 4.4],
    ['armor', 3.25],
  ][f.id]
  grant(f, buff, time)
}
export function inflict(f, o, a) {
  if (a.fin) {
    if (f.id === 0) grant(o, 'burn', 2.41)
    if (f.id === 1) grant(o, 'poison', 4.01)
    if (f.id === 2) grant(o, 'shock', 0.79)
    if (f.id === 3) grant(o, 'broken', 3.7)
  } else if (!a.super) {
    if (f.id === 1 && a.riposte) grant(o, 'poison', 2.01)
    if (f.id === 2 && f.combo % 4 === 0) grant(o, 'shock', 0.37)
    if (f.id === 0 && a.kind === 'hook') grant(o, 'burn', 1.21)
  }
}
export function updateStates(match, f, opponent, dt) {
  for (let key of Object.keys(f.status)) {
    const before = f.status[key],
      left = Math.max(0, before - dt)
    if (left === 0) delete f.status[key]
    else f.status[key] = left
    if (!f.hp || !['poison', 'burn'].includes(key) || f.status.immune) continue
    let period = key === 'poison' ? 1 : 0.6
    if (Math.ceil((before - 0.01) / period - 1e-6) <= Math.ceil((left - 0.01) / period - 1e-6)) continue
    let damage = Math.min(2, f.hp)
    f.hp -= damage
    match.stats[+opponent.blue].dealt += damage
    match.event('pulse', f, { key, damage, point: f.pos.clone().add(V(0, 2.24 + f.air, 0)) })
    if (!f.hp) {
      match.knockout(opponent, f)
      return
    }
  }
}
