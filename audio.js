// All sound is synthesized. Noise buffers are filled on the first user gesture.
let ac,
  out,
  noise,
  beat = 0,
  next = 0
let soundSeed = 1531
function vary() {
  return (soundSeed = (Math.imul(soundSeed, 1664525) + 1013904223) >>> 0) / 4294967296
}
let enabled = true
try {
  enabled = localStorage.getItem('wr-sfx') !== 'off'
} catch {}
function start() {
  if (!ac) {
    let Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    ac = new Context()
    let compressor = ac.createDynamicsCompressor()
    compressor.threshold.value = -12
    compressor.knee.value = 9
    compressor.ratio.value = 5
    compressor.attack.value = 0.002
    compressor.release.value = 0.126
    compressor.connect(ac.destination)
    out = ac.createGain()
    out.connect(compressor)
    out.gain.value = enabled ? 0.64 : 0
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
    let a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = vary() * 2 - 1
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {})
}
function voice(type, a, b, t, v, delay = 0, attack = 0.004) {
  if (!ac || !enabled) return
  let s,
    src,
    k = ac.createGain(),
    now = ac.currentTime + delay
  if (type === 'noise' || type === 'lowpass') {
    s = ac.createBufferSource()
    s.buffer = noise
    s.loop = true
    src = ac.createBiquadFilter()
    src.type = type === 'noise' ? 'bandpass' : 'lowpass'
    src.Q.value = 1.05
    s.connect(src)
  } else {
    s = src = ac.createOscillator()
    s.type = type
  }
  src.frequency.setValueAtTime(a, now)
  src.frequency.exponentialRampToValueAtTime(b, now + t * 0.89)
  k.gain.setValueAtTime(0.0001, now)
  k.gain.exponentialRampToValueAtTime(v, now + attack)
  k.gain.exponentialRampToValueAtTime(0.00012, now + t)
  src.connect(k)
  k.connect(out)
  if (s.buffer) s.start(now, vary() * 1.18)
  else s.start(now)
  s.stop(now + t + 0.05)
}
const low = (v = 1, delay = 0) => voice('sine', 145, 32, 0.39, 0.87 * v, delay)
// Short pitched air bursts and formants for exertion. No recorded samples.
function grunt(id, big, delay) {
  let f = [126, 98, 189, 77][id] * (0.89 + 0.2 * vary()),
    d = big ? 0.31 : 0.2
  for (let i = 1; i < 7; i++)
    voice(
      i === 1 ? 'triangle' : 'sine',
      i * f * 1.39,
      i * f * 0.65,
      d * (1 - i * 0.051),
      (0.078 / i + 0.018) * (big ? 1.4 : 1),
      delay,
      0.019,
    )
  voice('noise', f * 9, f * 4, d * 1.1, big ? 0.218 : 0.158, delay, 0.032)
}
function impact(id, heavy, fin, r) {
  // The fast slap leads a low resonant thump and the room reflection.
  let weight = fin ? 1.23 : heavy ? 1 : 0.68
  voice('noise', 5100 * r, 1210, 0.087, 0.85 * weight, 0, 0.0013)
  voice('lowpass', 2140 * r, 181, 0.165, 0.93 * weight, 0.003, 0.002)
  voice('triangle', 297 * r, 68, 0.121, 0.51 * weight, 0.004)
  voice('sine', 161 * r, heavy ? 38 : 57, heavy ? 0.425 : 0.271, 1.14 * weight, 0.009, 0.005)
  voice('lowpass', 560 * r, 142, 0.379, 0.88 * weight, 0.015, 0.008)
  voice('noise', 1682 * r, 595, 0.209, 0.44 * weight, 0.018)
  voice('noise', 1230, 488, 0.37, 0.149 * weight, 0.063)
  voice('noise', 910, 580, 0.39, 0.075 * weight, 0.121)
  if (heavy) {
    voice('sine', 77, 29, 0.514, 0.54, 0.047, 0.014)
    voice('noise', 520, 1487, 1.34, fin ? 0.157 : 0.087, 0.073, 0.14)
  }
  grunt(id, heavy, 0.038)
}
function sound(name, heavy = false, id = 0, fin = false) {
  if (!enabled || !ac) return
  let alt = 0.9 + 0.21 * vary()
  switch (name) {
    case 'click':
      voice('triangle', 665, 352, 0.092, 0.14)
      voice('noise', 5500, 1400, 0.12, 0.07)
      break
    case 'jump':
      voice('noise', 430, 1640, 0.297, 0.251, 0, 0.052)
      voice('sine', 114, 206, 0.238, 0.109)
      break
    case 'reel': {
      // A short rising chirp and an airy tail follow the spring back.
      let tone = [161, 215, 319, 122][id] * alt
      voice('triangle', tone, tone * 2.88, heavy ? 0.222 : 0.147, 0.047, 0.033, 0.055)
      voice('noise', 360, 3072, 0.215, 0.129, 0.03, 0.088)
      break
    }
    case 'land':
      voice('lowpass', 1019, 158, 0.211, 0.468)
      voice('sine', 124, 49, 0.238, id === 3 ? 0.476 : 0.245)
      break
    case 'immune':
      for (let i = 0; i < 3; i++) voice('sine', 632 + i * 186, 1600 + i * 192, 0.254, 0.087, i * 0.025)
      break
    case 'pulse':
      voice('noise', 1370, 518, 0.27, 0.091)
      voice('triangle', 258, 97, 0.139, 0.1)
      break
    case 'start':
      low()
      voice('noise', 171, 2310, 0.63, 0.14)
      voice('triangle', 275, 110, 0.45, 0.16)
      break
    case 'cover':
      voice('noise', 2580, 670, 0.116, 0.21)
      break
    case 'tick':
      voice('sine', 628, 575, 0.14, 0.14)
      break
    case 'bell':
    case 'end':
      for (let f of [682, 992, 1572, 1933, 2599]) voice('sine', f, f * 0.991, 1.9, 0.095)
      if (name === 'end') {
        low()
        voice('noise', 640, 1120, 1.61, 0.19, 0.17, 0.28)
      }
      break
    case 'hit':
    case 'counter':
    case 'break':
      impact(id, heavy, fin, alt)
      if (name === 'break') {
        voice('noise', 6800, 3400, 0.265, 0.41)
        voice('triangle', 440, 110, 0.213, 0.24, 0.023)
      }
      if (name === 'counter') voice('sine', 1200, 960, 0.163, 0.093, 0.034)
      break
    case 'clash':
    case 'parry':
    case 'block':
      low(0.51)
      voice('noise', 3400, 664, 0.152, 0.48)
      voice('lowpass', 873, 330, 0.31, 0.73)
      if (name === 'block') break
      for (let f of [548, 799, 1415, 2653])
        voice('sine', f * alt, f * 0.885 * alt, name === 'parry' ? 0.58 : 0.244, 0.094)
      break
    case 'swing':
    case 'dash':
    case 'miss':
      if (name === 'swing') {
        if (id === 0) {
          voice('noise', 640, 4578, 0.19, 0.246, 0.012, 0.118)
          voice('noise', 5607, 795, 0.096, 0.177, 0.132)
        }
        if (id === 1) voice('lowpass', 420, 125, 0.313, 0.49, 0, 0.082)
        if (id === 2) {
          voice('sine', 664, 237, 0.133, 0.052, 0.025, 0.046)
          voice('noise', 1198, 5512, 0.173, 0.28, 0.01, 0.073)
        }
        if (id === 3 && heavy) {
          voice('triangle', 74, 41, 0.297, 0.411, 0.01, 0.073)
          voice('lowpass', 770, 151, 0.37, 0.73, 0.014, 0.097)
        }
      }
      if (name === 'swing') {
        voice('noise', 491 * alt, 1982, 0.194, 0.25, 0, 0.078)
        voice('lowpass', 1277 * alt, 147, 0.302, heavy ? 0.71 : 0.48, 0, 0.092)
        if (heavy) grunt(id, false, 0.002)
      } else {
        voice('noise', 1851 * alt, 277, 0.43, 0.54, 0, 0.074)
        voice('triangle', 240 * alt, 43, 0.24, 0.122)
        if (name === 'dash') voice('noise', 5774, 1874, 0.164, 0.113, 0.02)
      }
      break
    case 'special':
      if (id === 0) {
        for (let i = 0; i < 4; i++)
          voice('sawtooth', 108 + i * 24, 57 + i * 8, 0.487, 0.041, 0.071 * i, 0.055)
      }
      if (id === 1) {
        for (let i = 0; i < 4; i++)
          voice('sine', 1304 + i * 100, 2004 + i * 175, 0.39, 0.041, 0.05 * i, 0.083)
      }
      if (id === 2) {
        for (let i = 0; i < 13; i++) voice('noise', 5777, 1400, 0.076, 0.32, 0.042 * i)
      }
      if (id === 3) {
        for (let i = 0; i < 3; i++) low(0.66, 0.16 * i)
      }

      for (let n of [1, 1.5, 2])
        voice(
          'triangle',
          n * [110, 87.31, 196, 65.41][id],
          n * [440, 261.63, 783, 164.81][id],
          0.51,
          0.13,
          0,
          0.149,
        )
      voice('noise', 112, 4628, 0.62, 0.28, 0, 0.201)
      low(1, 0.19)
      break
    case 'ready':
      for (let i = 0; i < 3; i++) voice('sine', 442 + i * 221, 442 + i * 221, 0.29, 0.11, i * 0.081)
      break
  }
}
function rhythm(active) {
  if (!active || !enabled || !ac || ac.currentTime < next) return
  next = Math.max(ac.currentTime, next) + 0.223
  let b = beat % 16
  beat++
  if (b === 0) {
    voice('noise', 566, 851, 3.68, 0.028, 0, 0.57)
  }
  if (b % 4 === 0 || b === 11) low(0.254)
  if (b % 2 === 1) voice('noise', 7745, 4380, 0.107, 0.046)
  if (b % 8 === 4) voice('noise', 1274, 261, 0.23, 0.096)
  if ([0, 3, 6, 8, 10, 14].includes(b)) {
    let f = [55, 55, 65.41, 49][Math.floor(beat / 16) % 4] * (b === 14 ? 1.5 : 1)
    voice('triangle', f * 1.07, f, 0.38, 0.109)
  }
}
export const audio = {
  start,
  sound,
  rhythm,
  get on() {
    return enabled
  },
  toggle() {
    enabled = !enabled
    start()
    if (out) out.gain.setTargetAtTime(enabled ? 0.64 : 0, ac.currentTime, 0.026)
    try {
      localStorage.setItem('wr-sfx', enabled ? 'on' : 'off')
    } catch {}
    sound('click')
  },
}
