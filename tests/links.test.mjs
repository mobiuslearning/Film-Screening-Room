import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseVideo } from '../src/lib/bilibili.ts'
import talks from '../src/data/commentaries.json' with { type: 'json' }
import featureFilms from '../src/data/movies.json' with { type: 'json' }
import { existsSync } from 'node:fs'

const list = [...featureFilms, ...talks]
test('Bilibili, AV, BV, multipart and player URLs', () => {
  const v = parseVideo('https://m.bilibili.com/video/BV1fb4y1o7so/?p=2&spm_id_from=foo')
  assert.equal(v.source, 'https://www.bilibili.com/video/BV1fb4y1o7so?p=2')
  assert.equal(parseVideo(v.embed).source, v.source)
  assert.match(parseVideo('av1234').embed, /aid=1234/)
  assert.equal(
    parseVideo('BV1fb4y1o7so').embed,
    parseVideo('https://www.bilibili.com/video/BV1fb4y1o7so').embed,
  )
  assert.equal(parseVideo('ep285026').source, 'https://www.bilibili.com/bangumi/play/ep285026')
  assert.match(parseVideo('https://www.bilibili.com/bangumi/play/ep285026').embed, /episodeId=285026/)
})
test('rejects spoofed domains, scripts, unresolved short links and invalid IDs', () => {
  for (const bad of [
    '',
    'ep0',
    'https://www.bilibili.com.evil.com/video/av13',
    'https://evil.org/video/BV1fb4y1o7so',
    'javascript:alert(1)',
    'https://b23.tv/test',
    'ss123',
    'https://www.bilibili.com/video/ep285026',
    'https://www.bilibili.com/bangumi/play/ss123',
  ])
    assert.equal(parseVideo(bad), null)
})
test('all configured films have distinct ids, valid links and local art when specified', () => {
  assert.equal(new Set(list.map((m) => m.id)).size, list.length)
  for (const m of list) {
    assert.ok(parseVideo(m.url))
    if (m.trailer) assert.ok(parseVideo(m.trailer))
    for (const path of [m.poster, m.backdrop])
      if (path?.startsWith('/')) assert.ok(existsSync('public' + path))
  }
})

test('commentary entries have distinct Bilibili sources', () => {
  const links = talks.map((t) => parseVideo(t.url).source)
  assert.equal(new Set(links).size, links.length)
})
