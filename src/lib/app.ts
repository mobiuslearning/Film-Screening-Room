import { categories, durationLabel, movies, type Movie } from './catalog'
import { parseVideo } from './bilibili'

const $ = <T extends HTMLElement = HTMLElement>(selector: string, scope: ParentNode = document) =>
  scope.querySelector<T>(selector)!
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]
const query = $<HTMLInputElement>('#query')
const sort = $<HTMLSelectElement>('#sort')
const theater = $<HTMLDialogElement>('#theater')
const editor = $<HTMLDialogElement>('#editor')
const confirmBox = $<HTMLDialogElement>('#confirm')
const slides = all('.slide')
const steps = all('[data-index]')
const hero = $('#hero')
const grid = $('#movies')
const cards = new Map(all('.card').map((el) => [el.dataset.id!, el]))

let toastTimer = 0
function toast(message: string) {
  const el = $('#toast')
  el.textContent = message
  el.hidden = false
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (el.hidden = true), 2200)
}

function read<T>(key: string): T[] {
  try {
    const data = JSON.parse(localStorage.getItem('sg:' + key) || '[]')
    if (Array.isArray(data)) return data
  } catch {
    /* use session state when storage is blocked */
  }
  return []
}
function write(key: string, data: unknown[]) {
  try {
    localStorage.setItem('sg:' + key, JSON.stringify(data))
  } catch {
    toast('浏览器存储不可用，本次更改仅在当前页面有效')
  }
}

let custom = read<Movie>('custom').filter(
  (m) =>
    m?.id?.startsWith('local-') &&
    Array.isArray(m.genres) &&
    typeof m.url === 'string' &&
    parseVideo(m.url),
)
let saved = read<string>('saved')
let recent = read<string>('recent')
let items = [...custom, ...movies]
let view = 'home',
  genre = '全部',
  slide = 0

function changeSlide(index: number) {
  slide = (index + slides.length) % slides.length
  slides.forEach((el, i) => {
    el.dataset.active = i === slide ? 'yes' : 'no'
    el.inert = i !== slide
    el.setAttribute('aria-hidden', String(el.inert))
    steps[i]?.setAttribute('aria-pressed', String(i === slide))
  })
  if ($('#current')) $('#current').textContent = String(slide + 1).padStart(2, '0')
}
steps.forEach((button, i) => (button.onclick = () => changeSlide(i)))
$('#prev')?.addEventListener('click', () => changeSlide(slide - 1))
$('#next')?.addEventListener('click', () => changeSlide(slide + 1))
let startX = 0,
  startY = 0
hero.addEventListener(
  'touchstart',
  (e) => {
    startX = e.touches[0].clientX
    startY = e.touches[0].clientY
  },
  { passive: true },
)
hero.addEventListener('touchend', (e) => {
  const dx = e.changedTouches[0].clientX - startX,
    dy = e.changedTouches[0].clientY - startY
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) changeSlide(slide - Math.sign(dx))
})

function updateSaves() {
  for (const button of all('[data-save]')) {
    const on = saved.includes(button.dataset.save!)
    const label = on ? '已收藏' : '收藏'
    button.setAttribute('aria-pressed', String(on))
    button.setAttribute('aria-label', on ? '取消收藏' : '收藏')
    if ($('span', button)) $('span', button).textContent = label
  }
}
function customCard(m: Movie) {
  const card = $<HTMLTemplateElement>('#custom-card').content.firstElementChild!.cloneNode(
    true,
  ) as HTMLElement
  card.dataset.id = m.id
  if (m.commentary) {
    card.classList.add('talk')
    const label = document.createElement('div')
    label.className = 'talk-label'
    label.textContent = '解说'
    $('.poster', card).append(label)
  }
  $('[data-save]', card).dataset.save = m.id
  $('[data-play]', card).dataset.play = m.id
  $('[data-play]', card).setAttribute('aria-label', '播放' + m.title)
  $('h3', card).textContent = $('.fallback span', card).textContent = m.title
  $('p', card).textContent = m.genres.join(' / ')
  if (m.poster?.startsWith('https://')) {
    const img = new Image()
    img.referrerPolicy = 'no-referrer'
    img.alt = ''
    img.loading = 'lazy'
    img.className = 'relative size-full object-cover'
    img.src = m.poster
    $('.fallback', card).after(img)
  }
  cards.set(m.id, card)
  grid.append(card)
}
grid.addEventListener(
  'error',
  (e) => {
    if (e.target instanceof HTMLImageElement) e.target.remove()
  },
  true,
)
custom.forEach(customCard)
let genreKey = ''
function updateGenres(pool: Movie[]) {
  const available = new Set(pool.flatMap((m) => m.genres))
  const names = [
    '全部',
    ...new Set([...categories, ...available].filter((g) => available.has(g) && g !== '全部')),
  ]
  const key = JSON.stringify(names)
  if (genreKey === key) return
  genreKey = key
  if (!names.includes(genre)) genre = '全部'
  $('.genres').replaceChildren(
    ...names.map((name) => {
      const btn = document.createElement('button')
      btn.textContent = name
      btn.onclick = () => {
        genre = name
        render()
        btn.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
      return btn
    }),
  )
}
const titles: Record<string, string> = {
  home: '电影片库',
  library: '电影片库',
  commentary: '电影解说',
  history: '观看历史',
  favorites: '我的收藏',
}
function render() {
  const term = query.value.trim().toLowerCase()
  const section = term ? 'search' : view
  const order = section === 'favorites' ? saved : section === 'history' ? recent : null
  const pool = items.filter((m) => {
    if (order) return order.includes(m.id)
    if (term)
      return [
        m.title,
        m.english,
        m.director,
        ...m.genres,
        m.commentary ? '电影解说' : '',
        m.description,
        m.year,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    return Boolean(m.commentary) === (section === 'commentary')
  })
  updateGenres(pool)
  const talksOnly = section === 'commentary' || (pool.length > 0 && pool.every((m) => m.commentary))
  grid.classList.toggle('talks', talksOnly)
  const ratingOption = sort.querySelector<HTMLOptionElement>('[value="rating"]')!
  ratingOption.hidden = talksOnly
  if (talksOnly && sort.value === 'rating') sort.value = 'default'
  const list = pool.filter((m) => genre === '全部' || m.genres.includes(genre))
  const seconds = (m: Movie) => m.seconds ?? (m.minutes ?? Infinity) * 60
  list.sort((a, b) => {
    if (sort.value === 'minutes') return seconds(a) - seconds(b)
    if (sort.value === 'year') return (b.year || 0) - (a.year || 0)
    if (sort.value === 'rating') return (b.rating || 0) - (a.rating || 0)
    return order ? order.indexOf(a.id) - order.indexOf(b.id) : 0
  })
  for (const card of cards.values()) card.hidden = true
  list.forEach((m, i) => {
    const el = cards.get(m.id)!
    el.hidden = false
    el.style.order = String(i)
  })
  hero.hidden = section !== 'home' || !slides.length
  document.body.classList.toggle('browsing', hero.hidden)
  $('#heading').textContent = titles[section] || '搜索结果'
  $('#clear-history').hidden = section !== 'history' || !recent.length
  sort.options[0].textContent = order ? '最近添加' : '推荐排序'
  if (section === 'history') sort.options[0].textContent = '最近观看'
  $('.sort span').textContent = sort.selectedOptions[0].textContent
  all('.genres button').forEach((el) =>
    el.setAttribute('aria-pressed', String(el.textContent === genre)),
  )
  all('nav a').forEach((el) => {
    if (el.getAttribute('href') === '#' + section) el.setAttribute('aria-current', 'page')
    else el.removeAttribute('aria-current')
  })
  $('#empty').hidden = !!list.length
  $('#empty p').textContent =
    genre !== '全部'
      ? '这个分类下还没有影片'
      : section === 'favorites'
        ? '还没有收藏的影片'
        : section === 'history'
          ? '还没有观看记录'
          : '没有找到相关影片'
  updateSaves()
}
function navigate() {
  const hash = location.hash.slice(1)
  view = Object.hasOwn(titles, hash) ? hash : 'home'
  genre = '全部'
  query.value = ''
  document.body.classList.remove('searching')
  sort.value = 'default'
  $('.genres').scrollLeft = 0
  render()
  window.scrollTo(0, 0)
}
function goLibrary(section = 'library') {
  if (location.hash === '#' + section) navigate()
  else location.hash = section
}
window.addEventListener('hashchange', navigate)
all('header a').forEach(
  (a) =>
    (a.onclick = () => {
      if (location.hash === a.getAttribute('href')) navigate()
    }),
)
$('#empty button').onclick = () => goLibrary()
sort.onchange = render
query.oninput = () => {
  genre = '全部'
  render()
  window.scrollTo(0, 0)
}
function search() {
  document.body.classList.add('searching')
  query.focus()
}
$('#search-open').onclick = () => {
  if (document.body.classList.contains('searching')) {
    query.value = ''
    document.body.classList.remove('searching')
    render()
  } else search()
}
query.onblur = (e) => {
  if (!query.value && e.relatedTarget !== $('#search-open')) document.body.classList.remove('searching')
}
document.addEventListener('keydown', (event) => {
  if ($('dialog[open]')) return
  if (document.activeElement === query) {
    if (event.key === 'Escape') {
      query.value = ''
      query.blur()
      render()
    }
    return
  }
  if (event.key === '/' && !event.ctrlKey && !event.metaKey) {
    event.preventDefault()
    search()
  }
  if (!hero.hidden && window.scrollY < hero.clientHeight && event.target !== sort) {
    if (event.key === 'ArrowLeft') changeSlide(slide - 1)
    if (event.key === 'ArrowRight') changeSlide(slide + 1)
  }
})

function confirmAction(text: string, action: () => void) {
  $('h2', confirmBox).textContent = text
  $('#accept').onclick = () => {
    confirmBox.close()
    action()
  }
  confirmBox.showModal()
}
$('#clear-history').onclick = () =>
  confirmAction('清空所有观看历史？', () => {
    recent = []
    write('recent', recent)
    render()
  })
function remove(m: Movie) {
  confirmAction('从本地片库移除《' + m.title + '》？', () => {
    theater.close()
    custom = custom.filter((item) => item.id !== m.id)
    items = [...custom, ...movies]
    cards.get(m.id)?.remove()
    cards.delete(m.id)
    recent = recent.filter((id) => id !== m.id)
    saved = saved.filter((id) => id !== m.id)
    write('custom', custom)
    write('recent', recent)
    write('saved', saved)
    genre = '全部'
    render()
  })
}

function play(m: Movie, preview = false) {
  const video = parseVideo(preview && m.trailer ? m.trailer : m.url)
  if (!video) return
  theater.classList.toggle('portrait', Boolean(m.commentary))
  $('#now').textContent = m.title + (m.commentary ? ' · 电影解说' : preview ? ' · 预告片' : '')
  $('.room-head p').textContent = [
    m.year,
    m.director,
    m.commentary ? m.genres.join(' / ') : '',
    !preview ? durationLabel(m) : '',
    !preview && m.access ? 'B 站' + m.access : '',
  ]
    .filter(Boolean)
    .join('  ·  ')
  const frame = document.createElement('iframe')
  frame.title = m.title
  frame.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media'
  frame.allowFullscreen = true
  frame.src = video.embed
  $('#screen').replaceChildren(frame)
  $<HTMLAnchorElement>('#original').href = video.source
  $('#version').hidden = !m.trailer
  $('#version').textContent = preview ? '播放正片' : '观看预告'
  $('#version').onclick = () => play(m, !preview)
  $('#remove').hidden = !m.id.startsWith('local-')
  $('#remove').onclick = () => remove(m)
  $('.room-foot .save').dataset.save = m.id
  if (!theater.open) theater.showModal()
  recent = [m.id, ...recent.filter((id) => id !== m.id)].slice(0, 100)
  write('recent', recent)
  updateSaves()
}
theater.onclose = () => {
  $('#screen').replaceChildren()
  render()
}
document.addEventListener('click', (event) => {
  const el = event.target as HTMLElement
  const button = el.closest<HTMLElement>('button')
  if (!button) return
  if (button.hasAttribute('data-close')) button.closest('dialog')?.close()
  const { save, play: id } = button.dataset
  if (save) {
    const on = saved.includes(save)
    saved = on ? saved.filter((x) => x !== save) : [save, ...saved]
    write('saved', saved)
    render()
  }
  if (id) play(items.find((m) => m.id === id)!)
})
const form = $<HTMLFormElement>('#add-form')
$('#add').onclick = () => {
  if (!form.querySelector('input')?.value)
    $<HTMLSelectElement>('select[name=kind]', form).value =
      view === 'commentary' ? 'commentary' : 'movie'
  editor.showModal()
}
form.oninput = (e) => (e.target as HTMLInputElement).setCustomValidity('')
form.onsubmit = (e) => {
  e.preventDefault()
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement
  const value = (name: string) => field(name).value.trim()
  const invalid = (name: string, msg: string) => {
    field(name).setCustomValidity(msg)
    field(name).reportValidity()
  }
  const video = parseVideo(value('url'))
  const title = value('title')
  const genres = [
    ...new Set(
      value('genres')
        .split(/[,，、\s/]+/)
        .filter(Boolean),
    ),
  ]
  if (!video)
    return invalid('url', '请使用 B 站完整视频地址、BV 号或 ep 分集链接。短链接请先在浏览器打开。')
  if (!title) return invalid('title', '请输入片名')
  if (!genres.length || genres.includes('全部')) return invalid('genres', '请填写具体影片类型')
  if (items.some((m) => parseVideo(m.url)?.source === video.source))
    return invalid('url', '这部影片已在片库中')
  const commentary = value('kind') === 'commentary'
  const m = {
    commentary,
    id: 'local-' + Date.now(),
    title,
    genres,
    url: video.source,
    poster: value('poster'),
  }
  custom.unshift(m)
  items = [...custom, ...movies]
  customCard(m)
  editor.close()
  form.reset()
  toast('已添加到本地片库')
  write('custom', custom)
  goLibrary(commentary ? 'commentary' : 'library')
}
navigate()
// Delay WebGL until the first layout and image have had a chance to paint.
if (window.WebGL2RenderingContext) {
  const start = () =>
    import('./cinema')
      .then(({ initCinema }) => initCinema(hero, theater))
      .catch(() => {
        /* CSS fallback */
      })
  if (typeof window.requestIdleCallback === 'function')
    window.requestIdleCallback(start, { timeout: 1300 })
  else setTimeout(start, 500)
}
