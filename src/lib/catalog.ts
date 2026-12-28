import raw from '../data/movies.json'
import talks from '../data/commentaries.json'
import { parseVideo } from './bilibili'

export interface Movie {
  id: string
  title: string
  genres: string[]
  url: string
  poster?: string
  year?: number
  english?: string
  director?: string
  minutes?: number
  seconds?: number
  commentary?: boolean
  rating?: number
  access?: string
  trailer?: string
  description?: string
  backdrop?: string
  priority?: number
}

export const movies: Movie[] = [...raw, ...talks.map((t) => ({ ...t, commentary: true }))]
export function durationLabel(movie: Movie) {
  if (!movie.seconds) return movie.minutes ? movie.minutes + ' 分钟' : ''
  return Math.floor(movie.seconds / 60) + ':' + String(movie.seconds % 60).padStart(2, '0')
}
const ids = new Set<string>()
for (const movie of movies) {
  if (
    !movie.title ||
    !movie.genres.length ||
    !movie.id ||
    movie.id.startsWith('local-') ||
    ids.has(movie.id) ||
    !parseVideo(movie.url) ||
    (movie.trailer && !parseVideo(movie.trailer))
  ) {
    throw new Error('请检查 movies.json 中的影片配置：' + movie.title)
  }
  ids.add(movie.id)
}
const featured = movies
  .filter((m) => !m.commentary && m.backdrop)
  .sort((a, b) => (b.priority || 0) - (a.priority || 0))
export const highlights = featured.length ? featured : movies.slice(0, 1)
export const categories = [
  '科幻',
  '剧情',
  '动作',
  '喜剧',
  '爱情',
  '动画',
  '悬疑',
  '奇幻',
  '冒险',
  '传记',
  '短片',
]
