import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, ARENA } from './combat.js'
import { roster } from './roster.js'
import { makeFrames, wind, rewind } from './spring.js'
import { V } from './math.js'
import { armChain, separate } from './joints.js'
import { grant } from './conditions.js'
const dt = 1 / 120
const command = (options = {}) => ({ x: 0, z: 0, fire: [false, false], ...options })
const left = command({ fire: [false, true] }),
  right = command({ fire: [true, false] })
function gym(a = 0, b = 1, training = true) {
  const events = []
  let game = new Match({ k: roster[a] }, { k: roster[b] }, 1, training, (name, f, data) =>
    events.push({ name, f, data }),
  )
  game.events = events
  game.p.pos.z = 1.38
  game.cpu.pos.z = -1.38
  game.ai = () => command()
  return game
}
function tick(m, n = 1, c = command()) {
  for (let k = 0; k < n; k++) m.tick(dt, c)
}
function strike(m, c = left) {
  tick(m, 1, c)
  for (let n = 0; n < 300 && (m.p.attack || m.p.sequence.length); n++) tick(m)
}
test('雄狮在普通连段的第三击使用鬃辫横扫', () => {
  let m = gym()
  strike(m)
  strike(m)
  strike(m)
  assert.deepEqual(
    m.events.filter((e) => e.name === 'hit').map((e) => e.data.damage),
    [7, 7, 17],
  )
  assert.equal(m.stats[0].best, 3)
  tick(m, 180)
  assert.equal(m.p.combo, 0)
})
test('四套必杀的段数、伤害与最后一击', () => {
  for (let i = 0; i < 4; i++) {
    let m = gym(i, (i + 1) % 4)
    strike(m, command({ special: true }))
    let hits = m.events.filter((e) => e.name === 'hit')
    assert.deepEqual(
      hits.map((e) => e.data.damage),
      [[9, 9, 16], [13, 20], [5, 6, 7, 13], [36]][i],
    )
    assert.ok(hits.at(-1).data.fin)
    assert.equal(m.events.filter((e) => e.name === 'special').length, 1)
    assert.ok(m.p.energy < 100)
  }
})
test('金雕挡住普通拳后可以回敬一记带毒的强化翼拳', () => {
  let m = gym(1, 0)
  let guard = command({ block: true })
  tick(m, 30, guard)
  m.ai = () => left
  tick(m, 1, guard)
  m.ai = () => command()
  tick(m, 90, guard)
  assert.equal(m.stats[0].guard, 1)
  assert.equal(m.stats[0].parry, 0)
  assert.equal(m.p.hp, 132)
  strike(m, right)
  assert.equal(m.stats[0].dealt, 17)
  assert.equal(m.p.riposte, 0)
  assert.ok(m.cpu.status.poison > 1.4)
})
test('野牛冲顶削减双倍护盾，第二拳可破防', () => {
  for (let i of [0, 3]) {
    let m = gym(i, 1)
    m.ai = () => command({ block: true })
    tick(m, 45)
    strike(m, right)
    assert.equal(m.cpu.shield, i === 3 ? 32 : 66)
    if (i === 3) {
      strike(m, right)
      assert.equal(m.cpu.shield, 0)
      assert.ok(m.cpu.hp < 132)
    }
  }
})
test('雪兔可以迅速连续闪避两次，随后逐次恢复', () => {
  for (let id of [0, 2]) {
    let m = gym(id, 1),
      d = command({ x: 1, dodge: true })
    tick(m, 1, d)
    tick(m, 36)
    tick(m, 1, d)
    assert.equal(m.events.filter((e) => e.name === 'dash').length, id === 2 ? 2 : 1)
    assert.equal(m.p.charges, 0)
    tick(m, 300)
    assert.equal(m.p.charges, id === 2 ? 2 : 1)
  }
})
test('精准格挡不会损失生命和护盾，并打开反击窗口', () => {
  let m = gym()
  m.ai = () => command({ block: m.p.attack?.phase === 'out' && m.p.attack.timer > 0.047 })
  strike(m)
  assert.equal(m.stats[1].parry, 1)
  assert.equal(m.cpu.hp, 132)
  assert.equal(m.cpu.shield, 100)
})
test('超出距离会打空，训练陪练倒下后会恢复', () => {
  let m = gym()
  m.p.pos.z = 6
  m.cpu.pos.z = -6
  strike(m, right)
  assert.equal(m.stats[0].hit, 0)
  m.p.pos.z = 1.38
  m.cpu.pos.z = -1.38
  m.cpu.hp = 1
  strike(m)
  assert.equal(m.cpu.hp, 0)
  assert.equal(m.reason, '')
  tick(m, 150)
  assert.equal(m.cpu.hp, 132)
})
test('回合超时、平局和两次击倒的计分', () => {
  let m = gym(0, 1, false)
  m.p.hp = m.cpu.hp = 100
  m.time = dt
  tick(m)
  assert.equal(m.winner, -1)
  assert.equal(m.reason, 'TIME')
  assert.deepEqual(m.wins, [0, 0])
  for (let k = 1; k <= 2; k++) {
    m.start()
    m.cpu.hp = 1
    strike(m, right)
    assert.equal(m.winner, 0)
    assert.equal(m.reason, 'K.O.')
    assert.deepEqual(m.wins, [k, 0])
  }
  assert.equal(m.stats[0].dealt, 2)
})
test('所有对阵和三个难度下，拳手始终在拳台内，比赛能够结束', () => {
  let seed = 53791
  const backup = Math.random
  try {
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    for (let a of roster)
      for (let b of roster)
        if (a !== b)
          for (let level = 0; level < 3; level++) {
            let m = new Match({ k: a }, { k: b }, level, false)
            for (let i = 0; i < 9100 && !m.reason; i++) {
              tick(
                m,
                1,
                command({
                  fire: [true, true],
                  x: Math.sin(i * 0.006),
                  z: 0.27,
                  dodge: i % 261 === 0,
                  special: m.p.energy >= 100,
                }),
              )
              for (let f of m.players) {
                assert.ok(f.pos.length() <= ARENA + 0.0001)
                assert.ok(
                  f.hp >= 0 &&
                    f.hp <= f.cfg.hp &&
                    f.energy >= 0 &&
                    f.energy <= 100 &&
                    f.shield <= 100 &&
                    f.shield >= 0,
                )
              }
            }
            assert.ok(['K.O.', 'TIME'].includes(m.reason))
          }
  } finally {
    Math.random = backup
  }
})

function longRange(a = 0, b = 1) {
  const m = gym(a, b)
  m.p.pos.z = 3.5
  m.cpu.pos.z = -3.5
  return m
}
test('四种螺旋的两端始终锚在关节和拳头上，圈距随行程改变', () => {
  const A = V(0, 1, 0),
    B = V(0, 1, 2),
    C = V(0, 1, 4),
    D = V(0, 1, 6)
  for (let id = 0; id < 4; id++)
    for (let side of [-1, 1]) {
      const frames = makeFrames()
      let points = []
      for (let [phase, timer] of [
        ['out', 0.41],
        ['out', 0.93],
        ['back', 0.4],
      ]) {
        const opened = wind(frames, id, side, A, B, C, D, 0, { phase, timer, duration: 1 })
        assert.equal(opened, 1)
        assert.ok(frames[0].p.equals(A) && frames.at(-1).p.equals(D))
        assert.ok(
          frames.every(
            ({ p, t, x, z }) =>
              Number.isFinite(p.length() + t.length() + x.length() + z.length()) &&
              Math.abs(x.dot(z)) < 1e-6,
          ),
        )
        let peaks = frames.filter(
          ({ p }, j) =>
            j > 0 && j < frames.length - 1 && p.x > frames[j - 1].p.x && p.x > frames[j + 1].p.x,
        )
        assert.ok(peaks.length >= 5)
        points.push(frames[64].p.clone())
      }
      assert.ok(points[0].distanceTo(points[1]) > 0.08)
      assert.ok(points[1].distanceTo(points[2]) > 0.08)
      assert.equal(wind(frames, id, side, A, B, C, D, 0, null), 0)
    }
  assert.ok(rewind(0.11, false) > rewind(0.11, true))
  assert.ok(rewind(0.89) < 0)
  assert.ok(Math.abs(rewind(1)) < 1e-7)
})

test('远程拳头沿弧线飞行，玩家可以分段引导而非瞬移落点', () => {
  const mid = []
  for (let x of [-1, 0, 1]) {
    let m = longRange()
    tick(m, 1, left)
    tick(m, 10)
    const a = m.p.attack
    assert.equal(a.phase, 'out')
    tick(m, 16, command({ x }))
    assert.ok(a.timer < a.duration && a.tip.y > 2)
    assert.equal(m.stats[0].hit, 0)
    mid.push(a.tip.x)
    tick(m, 60)
    assert.equal(m.stats[0].hit, 1)
  }
  assert.ok(mid[0] + 0.75 < mid[1] && mid[1] + 0.75 < mid[2] && mid[1] < -1.5)
})
test('落点锁定后，跳起或侧闪能避开来拳', () => {
  for (const evade of [{ jump: true }, { dodge: true, x: 1 }]) {
    let m = longRange()
    tick(m, 1, left)
    tick(m, 31)
    let a = m.p.attack
    assert.ok(a.timer / a.duration > 0.51 && a.phase === 'out')
    let locked = a.target.clone()
    m.ai = () => command(evade)
    tick(m)
    m.ai = () => command()
    tick(m, 38)
    assert.equal(m.stats[0].hit, 0)
    assert.equal(m.stats[1].dodges, 1)
    assert.ok(locked.distanceTo(a.tip) < 0.001)
  }
})
test('四向跳闪与实际位移一致，落地后可再次起跳', () => {
  for (let [x, z] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    let m = longRange(2, 0),
      p = m.p,
      start = p.pos.clone()
    tick(m, 1, command({ x, z, jump: true, dodge: true }))
    tick(m, 13)
    assert.ok(
      p.air > 0.5 &&
        p.pos
          .clone()
          .sub(start)
          .dot(V(x, 0, -z)) > 0.7,
    )
    assert.ok(p.leap.dot(p.dodgeDir) > 0.99)
    assert.ok(p.airSide * x + p.airFront * z > 0.8)
    tick(m, 111)
    assert.equal(p.air, 0)
    tick(m, 1, command({ jump: true }))
    assert.ok(p.air > 0)
  }
})
test('迎面的拳头在半途相撞，两边都不扣血', () => {
  const m = longRange(0, 0)
  m.ai = () => right
  tick(m)
  m.ai = () => command()
  tick(m, 22)
  tick(m, 1, left)
  tick(m, 100)
  const clash = m.events.filter((e) => e.name === 'clash')
  assert.equal(clash.length, 1)
  assert.ok(Math.abs(clash[0].data.point.z) < 1.2)
  assert.equal(m.stats[0].hit + m.stats[1].hit, 0)
})
test('交替出拳可以在上一侧回收时蓄力，回收完成还有衰减余振', () => {
  let m = longRange(2, 1)
  tick(m, 1, left)
  for (let i = 0; i < 90 && !m.p.attack?.connected; i++) tick(m)
  assert.ok(m.p.attack.connected)
  tick(m, 10, right)
  assert.equal(m.p.returning?.j, 1)
  assert.equal(m.p.attack.j, 0)
  tick(m, 13)
  assert.ok(Math.abs(m.p.arms[1].sway) > 0.005)
  tick(m, 155)
  assert.ok(!m.p.returning && Math.abs(m.p.arms[1].sway) < 0.001)
})
test('灼烧和中毒独立计时，可造成击倒并只结算一次', () => {
  let m = gym(0, 2, false)
  grant(m.cpu, 'burn', 2.41)
  grant(m.cpu, 'poison', 4.01)
  tick(m, 490)
  assert.equal(m.stats[0].dealt, 16)
  assert.deepEqual(m.cpu.status, {})
  m.cpu.hp = 1
  grant(m.cpu, 'poison', 1.01)
  tick(m, 240)
  assert.equal(m.reason, 'K.O.')
  assert.equal(m.winner, 0)
  assert.deepEqual(m.wins, [1, 0])
  assert.equal(m.stats[0].dealt, 17)
})
test('免疫会净化负面状态，在免疫窗口结束后恢复伤害', () => {
  let m = gym()
  for (let id of ['poison', 'shock', 'burn', 'broken']) grant(m.cpu, id, 3)
  grant(m.cpu, 'immune', 1.12)
  grant(m.cpu, 'poison', 4.01)
  assert.deepEqual(m.cpu.status, { immune: 1.12 })
  assert.equal(m.cpu.stun, 0)
  strike(m)
  assert.equal(m.stats[0].hit, 0)
  assert.ok(m.events.some((e) => e.name === 'immune'))
  tick(m, 145)
  strike(m)
  assert.equal(m.stats[0].hit, 1)
})
test('霸体降低伤害及击退，抵抗电击，普通状态会被电击打断', () => {
  let m = gym(0, 3)
  grant(m.cpu, 'armor', 2.5)
  grant(m.cpu, 'shock', 0.8)
  assert.equal(m.cpu.status.shock, undefined)
  tick(m, 1, right)
  for (let i = 0; i < 100 && !m.stats[0].hit; i++) tick(m)
  assert.equal(m.stats[0].dealt, 8)
  assert.equal(m.cpu.stun, 0)
  assert.ok(m.cpu.kick.length() < 0.3)
  let n = longRange()
  tick(n, 17, left)
  assert.equal(n.p.attack.phase, 'out')
  grant(n.p, 'shock', 0.79)
  tick(n, 50, right)
  assert.equal(n.p.attack, null)
  assert.equal(n.stats[0].hit, 0)
})
test('损坏只锁住一侧，倒计时结束后可再次使用', () => {
  let m = gym()
  grant(m.p, 'broken', 1.3)
  tick(m, 2, right)
  assert.equal(m.p.attack, null)
  strike(m, left)
  assert.equal(m.stats[0].hit, 1)
  tick(m, 163)
  strike(m, right)
  assert.equal(m.stats[0].hit, 2)
})
test('四种终极技的增益及末击状态都能在开场距离触发', () => {
  for (let id = 0; id < 4; id++) {
    let m = longRange(id, (id + 1) % 4)
    tick(m, 1, command({ special: true }))
    assert.ok(m.p.status[['fury', 'immune', 'speed', 'armor'][id]] > 0)
    tick(m, 178)
    assert.ok(m.cpu.status[['burn', 'poison', 'shock', 'broken'][id]] > 0)
    assert.ok(m.events.some((e) => e.name === 'hit' && e.data.fin))
  }
  let a = gym(),
    b = gym()
  grant(a.p, 'fury', 2)
  strike(a)
  assert.equal(a.stats[0].dealt, 9)
  a = gym()
  grant(a.p, 'speed', 2)
  tick(a, 30, command({ x: 1 }))
  tick(b, 30, command({ x: 1 }))
  assert.ok(a.p.pos.x > b.p.pos.x * 1.2)
})

test('前臂始终收进护腕，转向、举爪与防御时手掌不能反折露出断面', () => {
  for (let id of [0, 2, 3])
    for (let side of [-1, 1]) {
      let scale = [0.841, 0, 0.681, 1.415][id]
      for (let n = 0; n < 128; n++) {
        const t = (n * Math.PI) / 64
        const shoulder = V(0.52 * side, 2.06, 0.09)
        const palm = V(
          side * (0.6 + 0.33 * Math.cos(t)),
          1.79 + Math.sin(t) * 0.66,
          0.616 + 0.53 * Math.sin(2 * t),
        )
        const desired = V(-0.6 * side, Math.cos(t * 2), Math.sin(t * 3)).normalize()
        const { wrist, elbow, aim } = armChain(
          shoulder,
          palm,
          desired,
          V(0.78 * side, -1, -0.344),
          id,
          scale,
        )
        const forearm = wrist.clone().sub(elbow).normalize()
        const center = wrist.clone().sub(palm).divideScalar(scale)
        assert.ok(aim.dot(forearm) > 0.91)
        assert.ok(center.dot(aim) < -0.123 && center.dot(aim) > -0.208)
        assert.ok(center.cross(aim).length() < 0.000001)
      }
    }
})
test('近身拳套与脸部、护手之间保留距离，已伸出的拳头不受影响', () => {
  const face = V(0, 2.36, 0.15)
  let p = V(0.24, 2.26, 0.56)
  separate(p, face, 0.84)
  assert.ok(p.distanceTo(face) >= 0.8399)
  const end = V(0, 2.16, 5.6),
    q = end.clone()
  separate(q, face, 0.84)
  assert.ok(q.equals(end))
})
