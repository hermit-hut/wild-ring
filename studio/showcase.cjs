const { chromium } = require('playwright-core'),
  fs = require('fs')
const rate = 60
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
    const p = await b.newPage({
      viewport: process.argv[2] === 'dry' ? { width: 832, height: 468 } : { width: 1920, height: 1080 },
    })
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
    let ev = (func) => p.evaluate(func),
      key = (k) => p.keyboard.press(k),
      down = (k) => p.keyboard.down(k),
      up = (k) => p.keyboard.up(k)
    const session = await p.context().newCDPSession(p)
    let dir = process.argv[2] || 'highlights',
      record = dir !== 'dry'
    if (!fs.existsSync(dir)) fs.mkdirSync(dir)
    if (record && fs.readdirSync(dir).length) throw new Error('请选择空目录保存录制帧')
    // Drive the same game through its normal input path. Each six-second cut
    // contains a fighter introduction, regular attacks and one full ultimate.
    const frameCount = rate * 6
    let before = ''
    for (let i = 0; i < 4 * frameCount; i++) {
      let scene = Math.floor(i / frameCount),
        f = i % frameCount
      const step = ['d', 'a', 'd', 'a'][scene]
      if (f === 0) {
        if (scene) {
          await key('Escape')
          await ev(() => document.querySelector('#choices button:last-child').click())
        }
        await key(String(scene + 1))
        if (scene > 1) await key('ArrowUp')
      }
      if (f === 45) await key('t')
      if (f === 59) await key(scene === 1 ? 'k' : 'j')
      if (f === [72, 81, 68, 75][scene] || f === [105, 113, 102, 108][scene]) await key('v')
      if (f === 104 && scene !== 1 && scene !== 3) await key('k')
      if (f === [151, 131, 144, 132][scene]) {
        await down(step)
        await key('Shift')
        await key('u')
      }
      if (f === [164, 144, 157, 145][scene]) await up(step)
      if (f === [165, 144, 159, 149][scene]) await key('j')
      if (f === [208, 187, 196, 206][scene]) await key('i')
      if (f === [309, 292, 302, 304][scene]) await key(scene === 3 ? 'k' : 'j')
      if (f === 329 && scene === 1) await key('k')
      let state = await p.evaluate((i) => {
        window.frameNext(i / 60)
        return [
          document.querySelector('#animal').textContent,
          document.querySelector('.f1 .lifeNum').textContent,
          document.querySelector('#floaters').textContent,
          document.querySelector('#message strong').textContent,
        ].join(' ')
      }, i)
      if (state !== before) console.log(i, f, state)
      before = state
      if (!record && [37, 93, 102, 113, 147, 174, 220, 233, 248, 269, 288, 328].includes(f)) {
        await p.screenshot({ path: dir + '/' + String(i).padStart(4, '0') + '.jpg', quality: 92 })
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
