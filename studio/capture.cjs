const { chromium } = require('playwright-core'),
  fs = require('fs')
const rate = 60,
  part = +process.argv[4] || 1,
  enter = part === 1 ? 162 : 136,
  fight = enter + 140
;(async () => {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
    p.on('pageerror', (e) => console.error(e))
    await p.addInitScript(
      (args) => {
        window.dryRun = args.dry
        let n = args.seed
        Math.random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
        let callbacks = [],
          time = 0,
          anims = new WeakMap()
        performance.now = () => time * 1000
        window.requestAnimationFrame = (fn) => callbacks.push(fn)
        window.frameNext = (t) => {
          time = t
          let cb = callbacks
          callbacks = []
          cb.forEach((fn) => fn(t * 1000))
          if (!window.dryRun)
            for (let e of document.getAnimations()) {
              if (!anims.has(e)) {
                e.pause()
                anims.set(e, t)
              }
              e.currentTime = (t - anims.get(e)) * 1000
            }
        }
        window.AudioContext = class {
          constructor() {
            let ctx = (window.offline = new OfflineAudioContext(1, 48000 * 50, 48000))
            Object.defineProperty(ctx, 'currentTime', {
              get() {
                return time
              },
            })
            ctx.resume = async () => {}
            return ctx
          }
        }
      },
      { dry: process.argv[2] === 'dry', seed: +process.argv[3] || 1235929 },
    )
    await p.goto('file://' + process.cwd() + '/' + (process.env.FILE || 'reel.html'))
    let log = '',
      ev = (func) => p.evaluate(func),
      key = (k) => p.keyboard.press(k),
      down = (k) => p.keyboard.down(k),
      up = (k) => p.keyboard.up(k)
    const session = await p.context().newCDPSession(p)
    let dir = process.argv[2] || 'capture',
      record = dir !== 'dry'
    if (!fs.existsSync(dir)) fs.mkdirSync(dir)
    let lastBurst = -10,
      j = 0,
      side = '',
      finish = 0
    for (let i = 0; i <= 46 * rate; i++) {
      if (i === 0) await key(part === 1 ? '2' : '4')
      if (i === 72) await key(part === 1 ? '1' : '3')
      if (part === 2 && i === 79) await key('ArrowUp')
      if (i === enter) await key('Enter')

      let t = (i - fight) / rate
      let s = await p.evaluate((i) => {
        window.frameNext(i / 60)
        return [
          document.querySelector('#message strong').textContent,
          ...Array.from(document.querySelectorAll('.lifeNum')).map((x) => x.textContent),
          document.querySelector('#boost').classList.contains('on'),
          document.querySelector('#floaters').textContent,
          document.querySelector('h2').textContent,
        ]
      }, i)
      let now = s.join(' ')
      if (now !== log) {
        console.log(i, now)
        log = now
      }
      if (s[0] === 'K.O.' && !finish) finish = i + 102
      if (process.env.STILLS && ((i > fight && i % 111 === 0) || (finish && (finish - i) % 19 === 0))) {
        await p.screenshot({ path: 'dry/' + part + '-' + i + '.jpg', quality: 91 })
      }
      if (t > 0.092 && !finish) {
        let elapsed = t
        t = t % 14
        let next =
          t < 1.17
            ? 'a'
            : t < 2.01
              ? ''
              : t < 3.44
                ? 'd'
                : t < 5
                  ? 'w'
                  : t < 6
                    ? ''
                    : t < 8
                      ? 'd'
                      : t < 10
                        ? 'a'
                        : t < 11
                          ? 'w'
                          : t < 13
                            ? 'd'
                            : ''
        if (next !== side) {
          if (side) await up(side)
          if (next) await down(next)
          side = next
        }
        if (s[3] && elapsed - lastBurst > 2) {
          await key('i')
          lastBurst = elapsed
        } else if ((i - fight + 124) % (part === 1 ? 26 : 22) === 0 && elapsed - lastBurst > 0.68) {
          await key(j++ % 3 === 1 ? 'k' : 'j')
        }
        if ([62, 186, 310, 461, 740].includes(i - fight)) await down('Space')
        if ([76, 201, 326, 480, 757].includes(i - fight)) await up('Space')
        if (
          (part === 1
            ? [108, 197, 281, 359, 435, 519, 600]
            : [108, 120, 198, 209, 307, 398, 413, 525]
          ).includes((((i - fight + 124) / 2) % 532) + 0)
        )
          await key('Shift')
      }
      if (record) {
        let data = await session.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 96,
          fromSurface: true,
          optimizeForSpeed: true,
        })
        fs.writeFileSync(
          dir + '/' + String(i).padStart(4, '0') + '.jpg',
          Buffer.from(data.data, 'base64'),
        )
      }
      if (finish && i >= finish) break
    }
    if (record) {
      let raw = await ev(async () => {
        let x = (await offline.startRendering()).getChannelData(0)
        let bin = new Uint8Array(x.buffer),
          base = ''
        for (let i = 0; i < bin.length; i += 16383)
          base += btoa(String.fromCharCode(...bin.subarray(i, i + 16383)))
        return base
      })
      fs.writeFileSync(dir + '/audio.raw', Buffer.from(raw, 'base64'))
    }
  } finally {
    await b.close()
  }
})()
