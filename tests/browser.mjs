import talks from '../src/data/commentaries.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

// Serve only the production bundle. Use an empty response for the third-party
// player so this regression test works without a Bilibili account or media.
const root = resolve('dist')
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const file = join(root, path === '/' ? 'index.html' : path)
  const mime = {
    js: 'text/javascript',
    css: 'text/css',
    html: 'text/html',
    svg: 'image/svg+xml',
    jpg: 'image/jpeg',
    webp: 'image/webp',
    woff2: 'font/woff2',
  }
  try {
    const data = await readFile(file)
    res.setHeader('content-type', mime[file.split('.').at(-1)] || 'application/octet-stream')
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage()
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('https://player.bilibili.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>播放器</p>' }),
  )
  await page.goto('http://127.0.0.1:' + server.address().port)
  const $ = (s) => page.locator(s)
  const click = (s) => $(s).first().click()
  const count = () => $('.card:visible').count()
  const total = await count()
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 840 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  }
  await click('#next')
  assert.equal(await $('#current').innerText(), '02')
  await click('#prev')
  await click('.slide[data-active=yes] .save')
  await click('.slide[data-active=yes] .primary')
  assert.match(await $('#screen iframe').getAttribute('src'), /episodeId=285026/)
  await click('#version')
  assert.match(await $('#screen iframe').getAttribute('src'), /episodeId=286497/)
  await click('#theater [data-close]')
  await $('#screen iframe').waitFor({ state: 'detached' })
  await click('a[href="#favorites"]')
  await page.reload()
  await $('.card:visible').first().waitFor()
  assert.equal(await count(), 1)
  await $('#query').fill('诺兰')
  assert.equal(await count(), 4)
  await click('a[href="#library"]')
  await click('.genres button:text-is("短片")')
  assert.equal(await count(), 2)
  await click('[data-play="spring"]')
  assert.match(await $('#screen iframe').getAttribute('src'), /bvid=BV1fb4y1o7so/)
  await click('#theater [data-close]')
  await click('a[href="#history"]')
  await $('#clear-history').waitFor()
  assert.equal(await count(), 2)
  await click('#clear-history')
  await click('#accept')
  assert.equal(await count(), 0)
  await page.setViewportSize({ width: 390, height: 840 })
  await click('#add')
  for (const [name, value] of Object.entries({
    url: 'BV15z4y1U7HS',
    title: '大雄兔',
    genres: '短片 动画',
  }))
    await $('#editor input[name=' + name + ']').fill(value)
  await click('#editor [type=submit]')
  await page.waitForURL('**/#library')
  await page.reload()
  await $('[data-play^="local-"]').waitFor()
  assert.equal(await count(), total + 1)
  await click('[data-play^="local-"]')
  await click('#remove')
  await click('#accept')
  await $('[data-play^="local-"]').waitFor({ state: 'detached' })
  assert.equal(await count(), total)
  await click('a[href="#commentary"]')
  await $('.talk:visible').first().waitFor()
  assert.equal(await count(), talks.length)
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 840 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  }
  await click('.genres button:text-is("战争")')
  assert.equal(await count(), talks.filter((t) => t.genres.includes('战争')).length)
  await click('.genres button:text-is("全部")')
  await page.setViewportSize({ width: 390, height: 844 })
  for (const m of talks) {
    await click('[data-play="' + m.id + '"]')
    const iframe = $('#screen iframe')
    assert.equal(
      new URL(await iframe.getAttribute('src')).searchParams.get('bvid'),
      m.url.split('/').at(-1),
    )
    const rect = await iframe.boundingBox()
    assert.ok(Math.abs(rect.width / rect.height - 9 / 16) < 0.01)
    await click('#theater [data-close]')
    await iframe.waitFor({ state: 'detached' })
  }
  await click('#add')
  assert.equal(await $('select[name=kind]').inputValue(), 'commentary')
  await click('#editor [data-close]')
  await click('a[href="#library"]')
  await $('[data-play="spring"]').waitFor()
  assert.equal(await count(), total)
  assert.deepEqual(errors, [])
  console.log('Production bundle passed desktop and mobile browser checks.')
} finally {
  await browser?.close()
  server.close()
}
