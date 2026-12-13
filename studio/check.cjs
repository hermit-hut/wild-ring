const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--allow-file-access-from-files',
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
  let errors = []
  try {
    const url = pathToFileURL(path.resolve(process.argv[2] || 'WildRing.html')).href
    for (let touch of [false, true]) {
      let p = await b.newPage({
        hasTouch: touch,
        viewport: touch ? { width: 844, height: 390 } : { width: 1440, height: 900 },
      })
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('console', (e) => {
        if (e.type() === 'error') errors.push(e.text())
      })
      p.on('request', (req) => {
        if (req.url() !== url && !req.url().startsWith('data:')) errors.push(req.url())
      })
      await p.context().setOffline(true)
      await p.addInitScript(() => {
        let n = 100212
        Math.random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
        let arr = [],
          time = 0
        performance.now = () => time * 1000
        window.requestAnimationFrame = (fn) => arr.push(fn)
        window.advance = (frames) => {
          while (frames-- > 0) {
            time += 1 / 60
            let cb = arr
            arr = []
            cb.forEach((fn) => fn(time * 1000))
          }
        }
      })
      await p.goto(url, { waitUntil: 'load' })
      let key = (k) => p.keyboard.press(k),
        click = (s) => p.locator(s)[touch ? 'tap' : 'click']({ timeout: 3200 }),
        show = (s) => p.locator(s).isVisible(),
        txt = (s) => p.locator(s).innerText(),
        adv = (n) => p.evaluate((n) => advance(n), n),
        shot = async (n) => {
          if (!process.env.STILLS) return
          await p.waitForTimeout(350)
          await p.screenshot({ path: n + '.jpg', quality: 93 })
        }
      assert.equal(await show('#loading'), false, errors.join(' '))
      if (!touch) {
        await adv(37)
        await shot('lastMenu')
        await click('#help')
        assert.equal(await txt('h2'), '操作指南')
        await key('Escape')
        for (let i = 0; i < 4; i++) {
          await key(String(i + 1))
          await adv(25)
          assert.equal(await txt('#animal'), ['雄狮', '金雕', '雪兔', '野牛'][i])
          await click('#nextCpu')
          await click('#train')
          await adv(3)
          assert.ok((await txt('#dummy')).includes('静止'))
          let hp = Number(await txt('.f1 .lifeNum'))
          await key('v')
          await adv(2)
          assert.match(await txt('#round'), /0.4/)
          await key('v')
          await adv(2)
          assert.equal(await txt('#round'), 'TRAINING')
          await key('i')
          await adv(167)
          assert.ok(Number(await txt('.f1 .lifeNum')) < hp)
          await key('t')
          assert.ok((await txt('#dummy')).includes('还击'))
          await key('Escape')
          assert.equal(await txt('h2'), '训练暂停')
          await click('#choices button:last-child')
          assert.ok(await show('#menu'))
          console.log('trained', i + 1, errors)
        }
        await key('1')
        await click('#prev')
        await click('#start')
        await key('Enter')
        await adv(5)
        await p.keyboard.down('j')
        await p.keyboard.down('k')
        for (let i = 0; i < 102; i++) {
          if (await show('#overlay')) break
          if (await show('#boost.on')) await key('i')
          if (i === 4) await shot('lastPlay')
          await adv(50)
        }
        await p.keyboard.up('j')
        await p.keyboard.up('k')
        assert.ok(['对战胜利', '对战落败'].includes(await txt('h2')))
        console.log('final', await txt('h2'), await txt('#content'))
        await shot('lastWin')
        await click('#choices button:last-child')
        await p.reload()
        await adv(2)
        console.log('record', await txt('#record'))
        assert.match(await txt('#record'), /01/)
      } else {
        await click('#roster button:nth-child(3)')
        await adv(42)
        await click('#train')
        await adv(4)
        await click('#touch [data-bind=left]')
        await adv(32)
        await shot('lastTouch')
        assert.ok(Number(await txt('.f1 .lifeNum')) < 132)
        await click('#touch [data-bind=jump]')
        await adv(3)
        assert.ok(
          await p.locator('#touch [data-bind=jump]').evaluate((el) => el.classList.contains('sleep')),
        )
        await click('#pause')
        await click('#choices button:last-child')
        await p.setViewportSize({ width: 390, height: 844 })
        await adv(3)
        await shot('lastPort')
        console.log('touch ok')
      }
      await p.close()
    }
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
