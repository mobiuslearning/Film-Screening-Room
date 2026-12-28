/** Accept video identifiers and canonical links. Never iframe user input directly. */
export function parseVideo(input: string) {
  const text = input.trim()
  const bv = /^BV[0-9a-zA-Z]{10}$/
  const number = /^[1-9]\d{0,15}$/
  let id = text
  let params = new URLSearchParams()
  if (!bv.test(text) && !/^(av|ep)\d+$/.test(text)) {
    let url: URL
    try {
      url = new URL(text.startsWith('//') ? 'https:' + text : text)
    } catch {
      return null
    }
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null
    params = url.searchParams
    if (['www.bilibili.com', 'm.bilibili.com', 'bilibili.com'].includes(url.hostname)) {
      const path = url.pathname.replace(/^\/zh-Hans\//, '/')
      const video = path.match(/^\/video\/(BV\w{10}|av\d+)\/?$/)
      const episode = path.match(/^\/bangumi\/play\/(ep\d+)\/?$/)
      id = video?.[1] || episode?.[1] || ''
    } else if (url.hostname === 'player.bilibili.com' && url.pathname === '/player.html') {
      id = params.has('episodeId')
        ? 'ep' + params.get('episodeId')
        : params.get('bvid') || 'av' + params.get('aid')
    } else return null
  }
  const episode = id.startsWith('ep')
  const isBV = bv.test(id)
  if (!isBV && !(/^(ep|av)/.test(id) && number.test(id.slice(2)))) return null
  const source = new URL('https://www.bilibili.com/' + (episode ? 'bangumi/play/' : 'video/') + id)
  const player = new URL('https://player.bilibili.com/player.html')
  player.searchParams.set(isBV ? 'bvid' : episode ? 'episodeId' : 'aid', isBV ? id : id.slice(2))
  if (!episode) {
    for (const key of ['p', 'cid']) {
      const value = params.get(key)
      if (value && number.test(value)) {
        player.searchParams.set(key, value)
        source.searchParams.set(key, value)
      }
    }
  }
  player.searchParams.set('autoplay', '1')
  player.searchParams.set('danmaku', '0')
  return { source: source.href, embed: player.href }
}
