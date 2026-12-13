import {
  T,
  V,
  TAU,
  PI,
  sin,
  cos,
  min,
  max,
  clamp,
  mix,
  exp,
  smooth,
  scene,
  group,
  camera,
  renderer,
  resize,
} from './core.js'
import { draw, updateArena } from './arena.js'
import { pose, createFighter } from './animal.js'
import { states } from './conditions.js'
import { roster } from './roster.js'
import { Match, make } from './combat.js'
import { audio } from './audio.js'
import { Effects } from './effects.js'
const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s))
let actors = group(scene),
  boxers = roster.map((r) => createFighter(r.id)),
  user = 0,
  rival = 1,
  red,
  blue,
  introMan,
  swap = 1,
  toast = 0
for (let model of boxers) {
  actors.add(model.root)
  model.root.visible = false
}
function lineup() {
  renderer.setSize(300, 300, false)
  camera.aspect = 1
  for (let [i, f] of boxers.entries()) {
    f.root.visible = true
    let tmp = make(false, f)
    tmp.yaw = -0.14
    tmp.pos.set(0, 0, 0)
    pose(tmp, 1.38, true)
    let y = (i === 2 ? 2.63 : [2.67, 2.37, 2.66, 2.17][i]) * f.k.height
    camera.position.set(0.065, y + 0.16, 2.46)
    camera.lookAt(0, y - 0.019, 0.15)
    camera.fov = [46, 41, 58, 57][i]
    camera.updateProjectionMatrix()
    updateArena(0, camera.position, true)
    draw(true, actors)
    let btn = document.createElement('button'),
      thumb = document.createElement('canvas')
    thumb.width = thumb.height = 276
    thumb.getContext('2d').drawImage(renderer.domElement, 0, 0, 276, 276)
    btn.append(thumb)
    let label = document.createElement('span')
    label.textContent = f.k.animal
    btn.append(label)
    btn.setAttribute('aria-label', f.k.name + ' · ' + f.k.animal)
    btn.onclick = () => {
      btn.blur()
      audio.start()
      audio.sound('click')
      pick(i)
    }
    $('#roster').append(btn)
    f.root.visible = false
  }
  resize()
}
function pick(i, change = false) {
  let old = user
  if (!change) {
    user = (i + 4) % 4
    if (user === rival) rival = old
  } else {
    do {
      rival = (rival + i + 4) % 4
    } while (rival === user)
  }
  red = boxers[user]
  blue = boxers[rival]
  let k = red.k
  for (let m of boxers) m.root.visible = m === red
  if (!change) {
    swap = 0
    introMan = make(false, red)
    introMan.pos.set(0, 0, 0)
    document.documentElement.style.setProperty('--hot', k.color)
    $('#animal').textContent = k.animal
    $('#role').textContent = k.style
    $('#nick strong').textContent = k.name
    $('#nick i').textContent = k.tag
    $('#ability').textContent = k.ability
    $('#hint').textContent = k.hint
    $('#ultName').textContent = k.finisher
    $('#ultDesc').textContent = k.ultimate
    let panel = $('#profile')
    panel.classList.remove('swapped')
    void panel.offsetWidth
    panel.classList.add('swapped')
    all('#roster button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === user)))
  }
  $('#opponent').textContent = blue.k.name
  $('#opponent').style.color = blue.k.color
  for (let [j, model] of [red, blue].entries()) {
    $('.f' + j + ' .name strong').textContent = model.k.name
    $('.f' + j).style.setProperty('--c', model.k.color)
  }
  try {
    localStorage.setItem('wr-pair', JSON.stringify([user, rival]))
  } catch {}
}

const fx = new Effects(actors),
  clock = () => performance.now() / 1000
let match,
  state = 'menu',
  modal = '',
  age = 0,
  time = 0,
  previous = clock(),
  animated = 0,
  level = 1,
  record = [0, 0],
  scale = 1
let orbit = V(),
  point = V(),
  fov = 45
const levels = ['新秀', '职业', '冠军'],
  pad = (x) => String(x).padStart(2, '0')
try {
  let r = JSON.parse(localStorage.getItem('wr-record-1'))
  if (r && r.length === 2 && r.every(Number.isInteger)) record = r
  level = clamp(parseInt(localStorage.getItem('wr-level') || '1') || 0, 0, 2)
} catch {}
function setLevel(change = 0) {
  level = (level + 3 + change) % 3
  $('#difficulty').textContent = levels[level]
  try {
    localStorage.setItem('wr-level', level)
  } catch {}
}
const held = new Set(),
  pressed = new Set(),
  padKeys = new Set()
let stickPos = [0, 0],
  gpAxes = [0, 0],
  hasPad = false
function clear() {
  held.clear()
  pressed.clear()
  stickPos = [0, 0]
  $('#stick div').style.transform = ''
}
function down(k) {
  if (!held.has(k)) pressed.add(k)
  held.add(k)
}
function up(k) {
  held.delete(k)
}
function uiClick(el, fn) {
  $(el).addEventListener('click', (e) => {
    e.currentTarget.blur()
    audio.start()
    audio.sound('click')
    fn()
  })
}
function soundLabel() {
  $('#sound use').setAttribute('href', audio.on ? '#sounds' : '#mute')
  $('#sound').setAttribute('aria-pressed', String(audio.on))
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()?.catch(() => {})
  else if (document.documentElement.requestFullscreen)
    document.documentElement.requestFullscreen().catch(() => {})
  else if (document.documentElement.webkitRequestFullscreen)
    document.documentElement.webkitRequestFullscreen()
}
function screen(next) {
  if (!(state === 'count' && next === 'play')) clear()
  state = next
  age = 0
  let on = next !== 'menu'
  document.body.classList.toggle('play', on)
  $('#menu').hidden = on
  $('#hud').hidden = !on
  fx.root.visible = blue.root.visible = on
  $('#pause').style.visibility = next === 'end' ? 'hidden' : 'visible'
}
function menu() {
  close()
  pick(user)
  screen('menu')
  fx.clear()
  match = null
  setLevel()
  soundLabel()
  introMan.pos.set(0, 0, 0)
  introMan.yaw = -0.612
  $('#record').innerHTML =
    '本机战绩 <span><b>' + pad(record[0]) + '</b> 胜</span><span><b>' + pad(record[1]) + '</b> 负</span>'
}
function start(training) {
  close()
  match = new Match(red, blue, level, training, onEvent)
  newRound()
}
function newRound() {
  screen(match.training ? 'play' : 'count')
  toast = 0
  $('#skillToast').textContent = ''
  fx.clear()
  banner('', '')
  setDummy()
  audio.sound('start')
  lastTick = 0
  if (match.training) banner('TRAINING', '自由训练')
}
let lastTick = 0
function onEvent(name, f, data) {
  if (name === 'end') {
    screen('end')
    banner('')
  }
  if (name === 'special') {
    toast = 1.41
    let el = $('#skillToast')
    el.innerHTML = '<small>' + (f.blue ? 'CPU' : 'PLAYER') + '　/　ULTIMATE</small>' + f.cfg.finisher
    el.style.color = f.cfg.color
    el.classList.remove('pop')
    void el.offsetWidth
    el.classList.add('pop')
  }
  if (name === 'end') {
    toast = 0
    $('#skillToast').textContent = ''
  }
  if (name !== 'ready' || !f.blue)
    audio.sound(name, data?.heavy || data?.fin, f?.id, data?.fin || !f?.hp)
  fx.trigger(name, f, data)
}
function banner(a, b = '') {
  let title = $('#message strong')
  if (title.textContent === a && $('#message b').textContent === b) return
  title.textContent = a
  $('#message b').textContent = b
  let m = $('#message')
  m.classList.remove('pop')
  void m.offsetWidth
  m.classList.add('pop')
}
function setDummy() {
  let el = $('#dummy')
  el.classList.toggle('on', match.training)
  el.textContent =
    (match.active ? '陪练还击' : '陪练静止') +
    (matchMedia('(pointer:coarse)').matches ? '　切换' : '　[ T ]　慢放 [ V ]')
}
function changeDummy() {
  if (match?.training && state === 'play') {
    match.active = !match.active
    setDummy()
  }
}
function close() {
  modal = ''
  $('#overlay').hidden = true
  document.body.classList.remove('dim')
  clear()
}
function dialog(kind, head, title, body, choices) {
  clear()
  modal = kind
  document.body.classList.add('dim')
  $('#overlay').hidden = false
  $('.eyebrow').textContent = head
  $('h2').textContent = title
  $('#content').innerHTML = body
  let div = $('#choices')
  div.replaceChildren()
  for (let [name, fn] of choices) {
    let b = document.createElement('button')
    b.textContent = name
    if (!div.children.length) b.classList.add('primary')
    b.onclick = () => {
      audio.start()
      audio.sound('click')
      fn()
    }
    div.append(b)
  }
  $('.dialog').scrollTop = 0
}
const line = (a, b) => '<div class="line"><span>' + a + '</span><strong>' + b + '</strong></div>'
function guide() {
  let back = state === 'menu' ? close : pause
  dialog(
    'help',
    'HOW TO PLAY',
    '操作指南',
    '<p>自动锁定对手。每回合 75 秒，击倒对手或在时间结束时保留更多生命即可得分。先赢两回合获胜。</p>' +
      '<p>雄狮甩动双辫，第三击横扫。金雕用双翼格挡后反击。雪兔用长耳弹击，可以连闪两次。野牛以蹄轻击，低头冲顶时能削双倍护盾。</p>' +
      line('前进后退 · 绕对手移动', 'W S　·　A D　/　方向键') +
      line('轻击 · 重击', 'J　K　/　鼠标左、右键') +
      line('按住格挡 · 松开恢复护盾', '空格　/　L') +
      line('闪避 · 双箭头进度条显示冷却', 'Shift + 方向键') +
      line('起跳 · 可在空中接闪避', 'U 或 E　+　方向键') +
      line('出拳时控制弧线', 'A / D') +
      line('能量充满后释放终极技', 'I') +
      line('暂停 · 声音 · 全屏', 'Esc　M　F') +
      '<p><strong>' +
      red.k.name +
      ' · ' +
      red.k.ability +
      '</strong>　' +
      red.k.hint +
      '。必杀技「' +
      red.k.finisher +
      '」可破防。' +
      red.k.ultimate +
      '。</p>' +
      '<p>霸体能减伤并抵抗硬直，免疫能清除负面效果并避开伤害。中毒和灼烧会持续扣血，电击会让人短暂停顿，损坏会暂时封住一侧攻击。J 对应左拳，K 对应右拳。血条下方显示剩余时间。</p>' +
      '<p>按住攻击键可以连击，同时按住两个键便能交替攻击。距离太远容易打空，用 W 先靠近。对手光圈变红时侧闪，或在命中前瞬间格挡，抓住空档反击。攻击结束后才能防守。</p>' +
      '<p>选人时用 1–4 或左右键切换拳手，上下键更换对手。训练时按 T 切换陪练是否还击，按 V 在正常速度和 0.4 倍慢动作间切换。</p>' +
      '<p><strong>标准手柄</strong>　左摇杆移动，LT / RT 轻重击，LB 防守，RB 闪避，A 跳跃，Y 终极技，Start 暂停。触屏可用虚拟摇杆和按键，横屏视野更好。</p>',
    [['返回', back]],
  )
}
function pause() {
  if (!match || state === 'end') return
  dialog(
    'pause',
    'TIME OUT',
    match.training ? '训练暂停' : '比赛暂停',
    line('当前回合', 'R' + pad(match.round) + '　/　' + levels[match.level]) +
      line('本场命中', match.stats[0].hit + ' 拳') +
      line('累计伤害', match.stats[0].dealt),
    [
      ['继续', close],
      ['操作指南', guide],
      [
        '声音　' + (audio.on ? '开' : '关'),
        () => {
          audio.toggle()
          soundLabel()
          pause()
        },
      ],
      ['重新开始', () => start(match.training)],
      ['返回主菜单', menu],
    ],
  )
}
function result() {
  let won = match.wins[0] === 2,
    m = match.stats[0]
  record[won ? 0 : 1]++
  try {
    localStorage.setItem('wr-record-1', JSON.stringify(record))
  } catch {}
  dialog(
    'result',
    won ? 'VICTORY' : 'DEFEAT',
    won ? '对战胜利' : '对战落败',
    line(red.k.name + '　vs　' + blue.k.name, match.wins.join('　∶　')) +
      line('对手强度', levels[level]) +
      line(
        '命中率',
        (m.thrown ? Math.round((m.hit / m.thrown) * 100) : 0) +
          '%　（' +
          m.hit +
          ' / ' +
          m.thrown +
          '）',
      ) +
      line('最高连击', m.best + ' 拳') +
      line('累计伤害', m.dealt) +
      line('精准格挡', m.parry + ' 次'),
    [
      ['再战一场', () => start(false)],
      ['返回主菜单', menu],
    ],
  )
}
function escape() {
  if (modal) {
    if (modal === 'result') menu()
    else if (modal === 'help' && match) pause()
    else close()
  } else if (state === 'menu') return
  else pause()
}
const binds = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'west',
  ArrowLeft: 'west',
  KeyD: 'east',
  ArrowRight: 'east',
  KeyJ: 'left',
  KeyK: 'right',
  KeyU: 'jump',
  KeyE: 'jump',
  Space: 'guard',
  KeyL: 'guard',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyI: 'boost',
}
function command(key) {
  if (key === 'KeyM') {
    audio.toggle()
    soundLabel()
    if (modal === 'pause') pause()
    return
  }
  if (key === 'KeyF') {
    fullscreen()
    return
  }
  if (key === 'Escape') {
    escape()
    return
  }
  if (modal) {
    if (key === 'Enter') ($('#choices button:focus') || $('#choices button')).click()
    if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'ArrowUp' || key === 'ArrowLeft') {
      let arr = all('#choices button'),
        d = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1
      arr[(max(arr.indexOf(document.activeElement), 0) + d + arr.length) % arr.length].focus()
    }
    return
  }
  if (state === 'menu') {
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      pick(user + (key === 'ArrowRight' ? 1 : -1))
      audio.sound('click')
    } else if (key === 'Enter') {
      if (document.activeElement?.tagName === 'BUTTON') document.activeElement.click()
      else start(false)
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      pick(key === 'ArrowUp' ? 1 : -1, true)
      audio.sound('click')
    } else if (/^Digit[1-4]$/.test(key)) {
      pick(Number(key[5]) - 1)
      audio.sound('click')
    } else if (key === 'KeyT') start(true)
    return
  }
  if (key === 'KeyT') changeDummy()
  if (key === 'KeyV' && match?.training && state === 'play') {
    match.slow = !match.slow
    audio.sound('click')
  }
  if (key === 'Enter' && state === 'count') age = 2.34
}
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  if (binds[e.code] || ['Enter', 'Escape', 'KeyM', 'KeyF', 'KeyT'].includes(e.code)) e.preventDefault()
  if (e.repeat) return
  audio.start()
  if (!modal && (state === 'play' || state === 'count') && binds[e.code]) down(binds[e.code])
  else command(e.code)
})
window.addEventListener('keyup', (e) => up(binds[e.code]))
window.addEventListener('blur', () => {
  clear()
  if (match && state !== 'end' && !modal) pause()
})
document.addEventListener('visibilitychange', () => {
  previous = clock()
  if (document.hidden && match && state !== 'end' && !modal) pause()
})
window.addEventListener('pointercancel', (e) => {
  if (e.pointerType !== 'touch') {
    up('left')
    up('right')
  }
})
document.addEventListener('contextmenu', (e) => e.preventDefault())
uiClick('#lastCpu', () => pick(-1, true))
uiClick('#nextCpu', () => pick(1, true))
uiClick('#prev', () => setLevel(-1))
uiClick('#next', () => setLevel(1))
uiClick('#start', () => start(false))
uiClick('#train', () => start(true))
uiClick('#help', guide)
uiClick('#sound', () => {
  audio.toggle()
  soundLabel()
})
uiClick('#full', fullscreen)
uiClick('#pause', pause)
uiClick('#dummy', changeDummy)
$('#world').addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || modal || state !== 'play' || (e.button !== 0 && e.button !== 2))
    return
  audio.start()
  down(e.button === 0 ? 'left' : 'right')
})
window.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'touch') up(e.button === 0 ? 'left' : 'right')
})
for (let b of all('[data-bind]')) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    down(b.dataset.bind)
  }
  b.onlostpointercapture = () => up(b.dataset.bind)
}
let stick = $('#stick')
function stickMove(e) {
  let rect = stick.getBoundingClientRect(),
    x = ((e.clientX - rect.left) / rect.width) * 2 - 1,
    z = 1 - ((e.clientY - rect.top) / rect.height) * 2,
    l = max(1, Math.hypot(x, z))
  stickPos = [x / l, z / l]
  $('#stick div').style.transform = 'translate(' + (x / l) * 82 + '%,' + (-z / l) * 82 + '%)'
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  stickMove(e)
}
stick.onpointermove = (e) => {
  if (stick.hasPointerCapture(e.pointerId)) stickMove(e)
}
stick.onlostpointercapture = () => {
  stickPos = [0, 0]
  $('#stick div').style.transform = ''
}
const keyLabels = [
  ['WASD', '移动'],
  ['J / K', '轻击 / 重击'],
  ['空格', '格挡'],
  ['Shift', '闪避'],
  ['U', '跳跃'],
  ['I', '终极技'],
  ['Esc', '暂停'],
]
function displayKeys() {
  let pad = ['L', 'LT / RT', 'LB', 'RB', 'A', 'Y', 'Start']
  $('#keys').innerHTML = keyLabels
    .map(([k, v], i) => '<span><kbd>' + (hasPad ? pad[i] : k) + '</kbd>' + v + '</span>')
    .join('')
  $('#boost kbd').textContent = hasPad ? 'Y' : 'I'
}
function poll() {
  let g = navigator.getGamepads?.()?.find((p) => p?.connected && p.mapping === 'standard')
  if (hasPad !== !!g) {
    hasPad = !!g
    displayKeys()
    padKeys.clear()
    gpAxes = [0, 0]
  }
  if (!g) return
  let dead = (v) => (Math.abs(v) < 0.19 ? 0 : v)
  gpAxes = [dead(g.axes[0]), dead(-g.axes[1])]
  let names = { 3: 'boost', 4: 'guard', 5: 'dash', 6: 'left', 7: 'right' },
    nav = {
      0: 'Enter',
      1: 'Escape',
      9: 'Escape',
      12: 'ArrowUp',
      13: 'ArrowDown',
      14: 'ArrowLeft',
      15: 'ArrowRight',
    }
  for (let i = 0; i < g.buttons.length; i++) {
    if (g.buttons[i].pressed && !padKeys.has(i)) {
      padKeys.add(i)
      audio.start()
      if (i === 0 && !modal && state === 'play') pressed.add('jump')
      else if (nav[i]) command(nav[i])
      else if (i === 2 && state === 'menu' && !modal) start(true)
      else if (names[i]) pressed.add(names[i])
    }
    if (!g.buttons[i].pressed) padKeys.delete(i)
  }
}
function commands() {
  let use = (k) => held.has(k) || pressed.has(k),
    trig = (i) => padKeys.has(i)
  let c = {
    x: clamp(+use('east') - use('west') + stickPos[0] + gpAxes[0], -1, 1),
    z: clamp(+use('forward') - use('back') + stickPos[1] + gpAxes[1], -1, 1),
    fire: [use('right') || trig(7), use('left') || trig(6)],
    block: use('guard') || trig(4),
    dodge: pressed.has('dash'),
    jump: pressed.has('jump'),
    special: pressed.has('boost'),
  }
  pressed.clear()
  return c
}
const status = [0, 1].map((n) => {
  let g = $('.f' + n),
    find = (s) => g.querySelector(s)
  return {
    num: find('.lifeNum'),
    hp: find('.hp'),
    trail: find('.trail'),
    shield: find('.shield div'),
    power: find('.power div'),
    dash: find('.dash div'),
    wins: Array.from(g.querySelectorAll('.dots i')),
  }
})
function setText(el, s) {
  let x = String(s)
  if (el.textContent !== x) el.textContent = x
}
function meter(el, n) {
  el.style.transform = 'scaleX(' + n.toFixed(3) + ')'
}
const tags = [0, 1].map((i) => {
  let p = document.createElement('div')
  p.className = 'timers'
  $('.f' + i).append(p)
  return Object.fromEntries(
    Object.entries(states).map(([key, [label, color]]) => {
      let e = document.createElement('span')
      e.innerHTML = '<i></i><b></b><small></small>'
      e.style.setProperty('--ink', color)
      e.hidden = true
      p.append(e)
      return [key, { e, label, full: 0, prev: 0 }]
    }),
  )
})
function showConditions(f, i) {
  for (let [key, obj] of Object.entries(tags[i])) {
    const duration = key === 'riposte' ? f.riposte : f.status[key] || 0
    const el = obj.e
    if (duration <= 0) {
      if (!el.hidden) el.hidden = true
      obj.prev = 0
      continue
    }
    if (duration > obj.prev) {
      el.hidden = false
      obj.full = duration
      setText(el.children[1], (key === 'broken' ? (f.disabled ? '左拳' : '右拳') : '') + obj.label)
    }
    obj.prev = duration
    meter(el.firstChild, duration / obj.full)
    setText(el.lastChild, (Math.ceil(duration * 10) / 10).toFixed(1))
  }
}
function hud() {
  let { players, wins, round, time, training, p } = match
  status.forEach((s, i) => {
    let f = players[i]
    showConditions(f, i)
    setText(s.num, f.hp)
    meter(s.hp, f.hp / f.cfg.hp)
    meter(s.trail, f.hp / f.cfg.hp)
    meter(s.shield, f.shield * 0.01)
    meter(s.power, f.energy * 0.01)
    meter(
      s.dash,
      f.charges >= 1 && f.id !== 2
        ? 1
        : (f.charges + (f.dodgeCD ? 1 - clamp(f.dodgeCD / f.cfg.cd) : 0)) / (f.id === 2 ? 2 : 1),
    )
    s.dash.parentNode.classList.toggle('cooling', !f.charges)
    s.power.parentNode.classList.toggle('charged', f.energy >= 100)
    for (let k = 0; k < 2; k++) s.wins[k].classList.toggle('win', wins[i] > k)
  })
  setText($('#round'), training ? (match.slow ? '0.4× SLOW' : 'TRAINING') : 'ROUND ' + pad(round))
  setText($('#time'), training ? '∞' : pad(Math.ceil(time)))
  $('#time').style.color = time <= 10 ? 'var(--hot)' : 'white'
  let combo = $('#combo'),
    str = p.combo > 1 ? '<b>' + p.combo + '</b> 连击' : ''
  if (combo.innerHTML !== str) combo.innerHTML = str
  $('#boost').classList.toggle('on', p.energy >= 100 && state === 'play')
  $('#hud').classList.toggle('finish', state === 'end')
  $('#touch [data-bind=jump]').classList.toggle('sleep', p.air > 0 || p.land > 0)
  for (let j of [0, 1])
    document
      .querySelector('[data-bind=' + (j ? 'left' : 'right') + ']')
      .classList.toggle('sleep', !!p.status.broken && j === p.disabled)
  $('#touch [data-bind=dash]').classList.toggle('sleep', !p.charges)
  $('#touch [data-bind=boost]').classList.toggle('sleep', p.energy < 100)
}
function step(dt) {
  age += dt
  toast -= dt
  if (toast <= 0 && $('#skillToast').textContent) $('#skillToast').textContent = ''
  if (state === 'menu') return
  let { players, training } = match
  if (state === 'count') {
    let n = 3 - Math.floor(age / 0.78)
    if (n !== lastTick) {
      if (n > 0) {
        banner('ROUND ' + pad(match.round), n + '')
        audio.sound('tick')
      }
      lastTick = n
    }
    if (age >= 2.34) {
      screen('play')
      banner('FIGHT')
      audio.sound('bell')
    }
  } else if (state === 'play') {
    if (age > (training ? 0.384 : 0.327)) banner('')
    if (fx.freeze > 0) {
      fx.freeze -= dt
      return
    }
    let n = Math.ceil(dt * 120)
    for (let i = 0; i < n && state === 'play' && fx.freeze <= 0; i++) match.tick(dt / n, commands())
  } else if (state === 'end') {
    if (age < 0.113 && match.reason === 'K.O.') return
    if (age > 0.32)
      banner(
        match.reason,
        match.winner < 0 ? '平局 · 加赛一回合' : players[match.winner].cfg.name + ' 拿下本回合',
      )
    for (let f of players) {
      f.hurt = max(0, f.hurt - dt * 2.1)
      f.walk *= Math.exp(-dt * 9)
      f.guard *= Math.exp(-dt * 9)
      if (!f.hp) f.fall = smooth((age - 0.147) / 0.76) - 0.044 * sin(clamp((age - 0.907) / 0.163) * PI)
      else if (match.winner === +f.blue) f.win = smooth((age - 0.69) / 0.598)
      if (f.attack) {
        f.attack.phase = 'back'
        f.attack.duration = 0.482
        f.attack.timer = max(0, age - 0.113) * 0.76
        if (age > 0.743) f.attack = null
      }
      f.returning = null
      f.air = max(0, f.air - dt * 4.85)
      f.dash *= 1 - exp(dt, 12)
      if (!f.hp) {
        f.pos.addScaledVector(f.kick, dt * 0.37).clampLength(0, 6.63)
        f.kick.multiplyScalar(Math.exp(-dt * 6.3))
      }
    }
    if (age > 2.27) {
      if (match.wins.includes(2)) result()
      else {
        match.start()
        newRound()
      }
    }
  }
}
function showZoom(id) {
  return [5.65, 5.99, 5.84, 4.75][id]
}
let safety = 0
function frameCamera(dt, display) {
  if (display || age < 0.05) safety = 0
  let aspect = camera.aspect,
    portrait = aspect < 0.8,
    cut = age < 0.1
  if (display) {
    let h = red.k.height,
      ear = user === 2 ? 1 : 0
    let amp = showZoom(user),
      push = (1 - swap) ** 2
    if (portrait) {
      camera.position.set(0.13, 1.67 * h, (4.1 + 0.3 * ear + 0.4 * push) * h)
      camera.lookAt(0, (1.36 + 0.283 * ear) * h, 0)
      camera.fov = 59 + max(0, 0.54 - aspect) * 34
    } else {
      let tall = clamp((1.55 - aspect) / 0.75)
      camera.position.set(
        0.11 * cos(time * 0.38),
        h * (2.061 + 0.081 * sin(time * 0.72)),
        h * (amp + 0.53 * push + ear * 0.297 + 0.29 * tall),
      )
      camera.fov = 35.76 + 4 * tall + ear * 2.9
      camera.lookAt(
        -1.23 * h * clamp(aspect / 1.76, 0.704, 1.4) * (1 + 0.178 * ear + 0.23 * (user === 1)),
        (2.053 + ear * 0.422 - 0.05 * user) * h,
        0.072,
      )
    }
  } else {
    let { p, cpu } = match,
      dir = cpu.pos.clone().sub(p.pos),
      dist = dir.length()
    dir.normalize()
    let across = V(-dir.z, 0, dir.x),
      wide = clamp((dist - 3.15) * 0.22),
      zoom = state === 'count' ? smooth(1 - age / 2.34) : 0
    let end = state === 'end' ? smooth((age - 0.21) / 1.31) : 0
    let focusSkill = sin(PI * clamp(max(cpu.boost, p.boost) / 0.98))
    let aim = p.pos.clone().lerp(cpu.pos, 0.454)
    let altitude = max(p.air, cpu.air)
    let angle = 1.154 + sin(time * 0.7) * 0.094 - 0.24 * wide - 0.291 * zoom + 0.185 * focusSkill
    let span =
      4.971 +
      0.28 * dist +
      0.481 * max(0, dist - 4.29) +
      0.71 * max(0, dist - 7.54) +
      0.791 * altitude +
      zoom * 1.71 +
      0.502 * (p.id === 3 || cpu.id === 3) +
      0.618 * (p.id === 2 || cpu.id === 2) +
      0.389 * (p.id === 0 || cpu.id === 0) -
      fx.punch
    if (portrait) {
      span += 1.18
      angle = 0.644
    }
    let pos = aim
      .clone()
      .addScaledVector(dir, -span * cos(angle))
      .addScaledVector(across, span * sin(angle))
    pos.y =
      2.051 +
      0.474 * sin(time * 0.525) +
      0.92 * wide +
      0.593 * altitude +
      zoom * 1.29 -
      0.438 * focusSkill +
      (portrait ? 1.74 : 0)
    aim.y = 1.558 + 0.253 * (cpu.id === 2 || p.id === 2) + 0.115 * (cpu.id === 3 || p.id === 3)
    if (portrait) aim.y = 1.727
    aim.y += 0.418 * altitude + 0.11 * (p.id === 0 || cpu.id === 0)
    let goal = 41.81 - 0.753 * focusSkill + max(0, 1.51 - aspect) * 19 + 2.46 * p.dash + 1.316 * p.boost
    if (end) {
      let focus = p.pos.clone().lerp(cpu.pos, match.winner === 1 ? 0.39 : 0.61)
      let dest = focus
        .clone()
        .addScaledVector(across, 5.204 + 0.383 * dist + 0.527 * max(0, dist - 5.05))
        .addScaledVector(dir, match.winner === 1 ? -1.96 : 1.96)
      dest.y = 1.494
      pos.lerp(dest, end)
      focus.y = 1.756
      aim.lerp(focus, end)
    }
    let e = cut ? 1 : exp(dt, p.dash > 0.01 || cpu.dash > 0.01 ? 7.3 : 13.7)
    orbit.lerp(pos, e)
    point.lerp(aim, e)
    fov = mix(fov, goal, e)
    camera.position.copy(orbit)
    let a = fx.shake
    if (a > 0.001)
      camera.position
        .addScaledVector(across, a * cos(time * 127) * 0.38)
        .add(V(0, a * sin(time * 146) * 0.59, 0))
    // Fit the moving silhouettes in camera space. Keep ears above the ropes
    // and below the health bars, even when a dash crosses the camera axis.
    const focus = point.clone()
    const flight = max(p.air, cpu.air)
    focus.y += flight * 0.234
    const view = focus.clone().sub(camera.position).normalize()
    const lateral = V()
      .crossVectors(view, V(0, 1, 0))
      .normalize()
    const high = V().crossVectors(lateral, view).normalize()
    const tangent = Math.tan(((fov - 2.19 * fx.punch) * PI) / 360)
    let dolly = 0
    for (let f of [p, cpu]) {
      let edge = f.pos.clone().sub(camera.position)
      const top = ([3.436, 3.214, 3.995, 3.514][f.id] + f.air) * (1 - 0.75 * f.fall)
      const d = edge.dot(view)
      dolly = max(dolly, (Math.abs(edge.dot(lateral)) + 1.27) / (tangent * aspect * 0.928) - d)
      const bottom = -edge.dot(high)
      edge.y += top
      const room = 0.833 - 0.103 * clamp(f.air)
      dolly = max(
        dolly,
        edge.dot(high) / (tangent * room) - edge.dot(view) + 0.14,
        bottom / (tangent * 0.922) - d,
      )
    }
    safety = mix(safety, dolly, exp(dt, dolly > safety ? 32 : 6.7))
    camera.position.addScaledVector(view, -max(safety, dolly - 0.32))
    camera.lookAt(focus)
    camera.rotateZ(a * 0.126 * sin(time * 89) + 0.014 * p.strafe + 0.022 * p.dash * p.dashSide)
    camera.fov = fov - 2.19 * fx.punch
  }
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
let fpsTime = 0,
  fpsFrames = 0
function frame() {
  let now = clock(),
    real = now - previous,
    dt = clamp(real, 0, 0.065)
  previous = now
  requestAnimationFrame(frame)
  if (document.hidden) return
  poll()
  if (modal) return
  if (state === 'play' && match.training && match.slow) dt *= 0.4
  time += dt
  step(dt)
  let display = state === 'menu'
  if (__WITH_MUSIC__) audio.rhythm(state === 'play' && !match?.training)
  if (display) {
    swap = min(1, swap + dt * 2.37)
    introMan.yaw =
      (user === 1 ? -0.436 : user === 2 ? -0.371 : -0.506) +
      0.128 * sin(time * 0.763) -
      0.53 * (1 - swap) ** 2
    pose(introMan, time, true)
  } else {
    if (state !== 'play' || fx.freeze <= 0) animated += dt * (state === 'end' ? 0.22 : 1)
    pose(match.p, animated)
    pose(match.cpu, animated)
    hud()
  }
  frameCamera(dt, display)
  if (!display) fx.update(dt, match, time, state === 'play' && fx.freeze <= 0)
  updateArena(time, camera.position, display)
  draw(display, actors)
  if (dt > 0.001 && age > 1) {
    fpsFrames++
    fpsTime += real
    if (fpsTime >= 2.2) {
      let rate = fpsFrames / fpsTime,
        next = rate < 44 ? max(0.61, scale - 0.13) : rate > 57 ? min(1, scale + 0.06) : scale
      if (next !== scale) {
        scale = next
        resize(scale)
      }
      fpsTime = fpsFrames = 0
    }
  }
}
window.addEventListener('resize', () => {
  resize(scale)
  if (modal) {
    frameCamera(0, state === 'menu')
    draw(state === 'menu', actors)
  }
})
lineup()
// Compile the combat materials before the first punch so the hit stop stays intentional.
function warmup() {
  let sample = V(0, 2, 0)
  fx.root.visible = true
  fx.trigger('hit', make(true, boxers[1]), { point: sample, damage: 7, heavy: true })
  let a = make(false, boxers[0]),
    b = make(true, boxers[1])
  fx.update(1 / 60, { players: [a, b], cpu: b }, 0, false)
  for (let w of fx.wakes) w.ribbon.visible = true
  draw(false, actors)
  fx.clear()
}
warmup()
try {
  let pair = JSON.parse(localStorage.getItem('wr-pair'))
  if (pair?.length === 2 && pair.every((n) => Number.isInteger(n) && roster[n]) && pair[0] !== pair[1])
    [user, rival] = pair
} catch {}
menu()
displayKeys()
frame()
$('#loading').hidden = true
