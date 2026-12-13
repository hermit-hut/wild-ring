import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, ARENA } from './combat.js'
import { roster } from './roster.js'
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
test('墨山挡住普通拳后可以回敬一记强化掌击', () => {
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
