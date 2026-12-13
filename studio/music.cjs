const fs = require('fs'),
  dir = process.argv[2],
  last = dir === 'cut2',
  show = process.argv.includes('--showcase'),
  R = 48000,
  length = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length * 800,
  { sin, cos, PI, exp, tanh, min, max, abs, pow } = Math,
  TAU = PI * 2
const chan = () => new Float32Array(length)
let dry = chan(),
  left = chan(),
  right = chan()
const gameFile = fs.readFileSync(dir + '/audio.raw'),
  game = new Float32Array(gameFile.buffer, gameFile.byteOffset, gameFile.length / 4)
dry.set(game.subarray(0, length))
console.log(dir, length / R, Math.max(...dry.subarray(72000, 162000).map(Math.abs)))
let seed = last ? 8943 : 68500
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 2147483648 - 1
}
function synth(start, dur, vol, fn, pan = 0, direct = false) {
  let beg = Math.floor(start * R),
    n = Math.ceil(dur * R)
  for (let i = 0; i < n; i++) {
    let q = beg + i,
      y = vol * fn(i / R, i / n, i) * min(1, i / 32, (n - i) / 105)
    if (q >= length || q < 0) continue
    if (direct) dry[q] += y
    else {
      left[q] += y * (1 - pan)
      right[q] += y * (1 + pan)
    }
  }
}
function boom(at, v) {
  synth(at, 0.98, v, (t, p) => sin(TAU * (40 * t + 4.95 * (1 - exp(-32 * t)))) * exp(-4.64 * t), 0, true)
  synth(at, 0.37, v * 0.18, (t, p) => noise() * exp(-19 * t), 0, true)
}
function sweep(end, d, v, pan, inv = false) {
  let a = 0,
    b = 0
  synth(
    end - d,
    d,
    v,
    (t, p) => {
      let u = inv ? 1 - p : p
      a += (noise() - a) * (0.032 + 0.18 * u * u)
      b += (a - b) * 0.062
      return (a - b) * pow(u, 1.6) * min(1, (1 - p) * 23) * min(1, p * 17)
    },
    pan,
    true,
  )
}
function clink(at, v, p = 0, freq = 551) {
  synth(
    at,
    0.28,
    v,
    (t) =>
      0.4 * sin(TAU * t * freq) * exp(-23 * t) +
      sin(TAU * t * freq * 2.34) * 0.3 * exp(-46 * t) +
      noise() * 0.49 * exp(-103 * t),
    p,
    true,
  )
}
// Each cut lasts four bars. Leave a gap in the beat for the final charge.
const hit = show ? 22 : (length / 800 - 123) / 60,
  start = show ? 3 : (last ? 276 : 302) / 60,
  beat = show ? 0.375 : (hit - start) / 28,
  enter = start - 140 / 60
boom(0.001, 0.328)
if (show) {
  for (let i = 0; i < 4; i++) {
    let at = i * 6,
      fin = [5, 4.033, 4.683, 4][i] + at
    if (i) {
      sweep(at, 0.333, 0.37, 0.22)
      boom(at, 0.263)
    }
    sweep(at + 0.75, 0.291, 0.307, -0.26)
    clink(at + 0.75, 0.129, 0.23, 330 + i * 90)
    sweep(at + 1.65, 0.399, 0.39, 0.31)
    sweep(at + 3.32, 0.664, 0.36, -0.26)
    if (i < 3) {
      sweep(fin, 0.348, 0.39, 0.126)
      boom(fin, 0.24)
    }
  }
} else {
  sweep(1.213, 0.35, 0.421, 0.32)
  boom(1.213, 0.242)
  sweep(enter, 0.412, 0.42, -0.21)
  boom(enter, 0.288)
  for (let t = 0; t < 3; t++) clink(enter + t * 0.78, 0.147, 0.3, 330 + 55 * t)
}
for (let k = 0; k < 4; k++) {
  const base = last ? 61.735 : 55
  synth(
    0.33 * k,
    1.14,
    0.043,
    (t, u) => sin(TAU * base * (k === 3 ? 3 : 2) * t + 1.4 * sin(TAU * base * t)) * sin(PI * u) ** 2,
    0.25 * (k % 2 ? 1 : -1),
  )
}
let p = 0,
  q = 0
synth(0, length / R, 0.028, (t, u) => {
  p += 0.119 * (noise() - p)
  q += 0.046 * (p - q)
  let swell = exp(-((t - hit) ** 2) * 0.67) + 0.74 * exp(-((t - start) ** 2))
  return (p - q) * (0.44 + swell * 3.6) * min(t, (1 - u) * 17, 1)
})
sweep(start, 1, 0.48, -0.17)
boom(start, 0.32)
if (!show) sweep(last ? 14.68 : 8.62, 0.47, 0.35, 0.25)
sweep(hit, 0.48, 0.47, -0.2)
boom(hit, 0.48)
function kick(at, v) {
  synth(
    at,
    0.397,
    v,
    (t) =>
      tanh(1.41 * sin(TAU * (49 * t + 2.32 * (1 - exp(-57 * t)) + 0.72 * (1 - exp(-18 * t))))) *
        exp(-9 * t) +
      0.112 * noise() * exp(-134 * t),
  )
}
function perc(at, v) {
  let a = 0
  synth(
    at,
    0.265,
    v,
    (t) => {
      a += (noise() - a) * 0.59
      return a * exp(-17.5 * t) + 0.63 * sin(TAU * (176 * t + 0.47 * (1 - exp(-85 * t)))) * exp(-29 * t)
    },
    0.11,
  )
}
function hat(at, v, wide = false) {
  let a = 0
  synth(
    at,
    wide ? 0.245 : 0.093,
    v,
    (t) => {
      let s = noise(),
        b = s - a
      a = s
      return b * exp(-(wide ? 18 : 61) * t)
    },
    0.18 * sin(at * 6.95),
  )
}
function bass(at, dur, f, v) {
  let lp = 0
  synth(at, dur, v, (t, p) => {
    let a = t * TAU * f,
      env = exp(-5.4 * t),
      w = sin(a + env * 0.63 * sin(a * 2))
    for (let k of [2, 3, 4, 5, 7, 11]) w += ((min(1, 0.16 + env * 1.28) * sin(k * a)) / k) * 0.855
    lp += 0.127 * (tanh(1.79 * w) - lp)
    return lp * min(1, 85 * t, (1 - p) * 6) * (0.52 + 0.48 * env)
  })
}
function arp(at, f, v, pan) {
  for (let j = 0; j < 3; j++) {
    synth(
      at + j * 0.375,
      0.39,
      v * pow(0.31, j),
      (t, p) =>
        sin(TAU * t * f + 1.29 * exp(-20 * t) * sin(TAU * f * t * 2)) *
        exp(-10.47 * t) *
        min(1, t * 380),
      j === 1 ? -pan : pan,
    )
  }
}
let tones = last
  ? [61.735, 61.735, 61.735, 46.249, 55, 51.913, 61.735, 46.249, 61.735]
  : [55, 55, 55, 43.654, 55, 48.999, 43.654, 48.999, 55]
if (show)
  tones = [
    55, 55, 43.654, 48.999, 55, 65.406, 43.654, 48.999, 73.416, 65.406, 55, 48.999, 43.654, 48.999, 55,
  ]
for (let k = show ? 0 : -1; k < (show ? 15 : 9); k++) {
  let o = start + (k - 2) * 4 * beat,
    fr = tones[k] || tones[0],
    light = show ? k % 4 === 0 : k < 0 || k === 1 || k === 6,
    accent = k === 3 || k === 8 || k === 9 || k === 11
  for (let j = 0; j < 16; j++) {
    let at = o + (j * beat) / 4
    if (at > hit - 0.44 || (at > start - 0.26 && at < start)) continue
    if ((!light && [0, 6, 8, 11, 14].includes(j)) || (light && [0, 8].includes(j)))
      kick(at, light ? 0.192 : 0.286)
    if (j === 4 || j === 12) perc(at, light ? 0.067 : 0.159)
    if ((!light && j % 2 === 0) || (light && j % 4 === 2))
      hat(at, j % 4 === 2 ? 0.044 : 0.023, j % 8 === 6)
    if (!light && [11, 15].includes(j)) hat(at, 0.024)
    if ((!light && [0, 3, 6, 8, 11, 14].includes(j)) || (light && [0, 6, 8, 14].includes(j))) {
      let notes = accent ? [1, 1, 1, 1, 1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 1] : []
      bass(at + 0.02, j % 8 === 0 ? 0.329 : 0.185, fr * (notes[j] || 1), light ? 0.089 : 0.136)
    }
    if ([2, 7, 10, 13].includes(j) && k !== 4) {
      let mel = (
        last
          ? [493.88, 369.99, 587.33, 739.99, 493.88, 739.99, 587.33, 369.99]
          : [440, 329.63, 523.25, 392, 440, 329.63, 261.63, 329.63]
      )[((k + 2) % 2) * 4 + [2, 7, 10, 13].indexOf(j)]
      arp(at, mel, light ? 0.068 : 0.049, j % 3 === 0 ? 0.43 : -0.42)
    }
  }
  for (let f of [fr * 2, fr * 3, fr * 4])
    synth(
      o,
      2.32,
      0.026,
      (t, p) => sin(TAU * f * t + 0.27 * sin(4 * t)) * sin(PI * p),
      f === fr * 2 ? 0.31 : -0.39,
    )
}
for (let j = 0; j < 11; j++) perc(hit - beat * 2.5 + (j * beat) / 5, 0.062 + 0.003 * j)
for (let f of last ? [123.47, 185, 246.94, 293.66, 369.99] : [110, 164.81, 220, 261.63, 329.63])
  synth(
    hit,
    2.05,
    0.062,
    (t, p) => sin(TAU * t * f + 0.86 * sin(t * 1.25)) * exp(-2.36 * t),
    0.44 * sin(f),
  )
for (let i = 0; i < 3; i++)
  arp(
    hit + 0.09 + i * 0.092,
    (last ? [246.94, 369.99, 493.88] : [220, 329.63, 440])[i],
    0.11,
    i * 0.4 - 0.4,
  )
for (let j of show ? [3, 7, 11, 13] : [3, 7, 8]) {
  let t = start + (j - 2) * 4 * beat
  for (let i of [0, 3, 6])
    synth(
      t + i * beat * 0.5,
      0.379,
      0.028,
      (t, p) => sin(TAU * t * tones[j] * 4 + 0.82 * sin(t * TAU * tones[j] * 6)) * sin(PI * p) ** 0.72,
      -0.41,
    )
}
let out = new Float32Array(length * 2)
for (let i = 0; i < length; i++) {
  let t = i / R,
    k = min(1, (length - i) / 10437)
  let delay = (dry[i - 8119] || 0) * 0.091 + (dry[i - 16067] || 0) * 0.033
  out[2 * i] = 0.947 * tanh((dry[i] + left[i] + delay) * 1.53) * k
  out[2 * i + 1] =
    0.947 *
    tanh((dry[i] + right[i] + 0.082 * (dry[i - 6379] || 0) + 0.044 * (dry[i - 13013] || 0)) * 1.53) *
    k
  dry[i] = 0.946 * tanh(dry[i] * 1.88) * k
}
if (out.some((n) => !Number.isFinite(n))) throw Error('Non-finite audio')
fs.writeFileSync(dir + '/mix.raw', Buffer.from(out.buffer))
