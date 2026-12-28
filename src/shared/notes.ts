import { moveItem } from './nav'
import type { Note } from './types'

/**
 * 侧栏便签过滤：query 大小写不敏感地匹配名称/正文/标签；
 * tag 非空时先按标签精确筛，再叠加 query，两者取交集。
 */
export function filterNotes(notes: Note[], query: string, tag: string): Note[] {
  const q = query.trim().toLowerCase()
  return notes.filter(n => {
    if (tag !== '' && !n.tags.includes(tag)) return false
    if (q === '') return true
    return (
      n.name.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      n.tags.some(t => t.toLowerCase().includes(q))
    )
  })
}

/**
 * 侧栏默认视图：最近使用的 n 个（lastUsedAt 降序，同刻按收藏顺序；默认 5），
 * 空位用从未复制过的按收藏顺序补满——保证新收藏的便签能被看见。
 */
export function defaultNotes(notes: Note[], n = 5): Note[] {
  const indexed = notes.map((n, i) => ({ n, i }))
  const used = indexed
    .filter(x => x.n.lastUsedAt !== undefined)
    .sort((a, b) => b.n.lastUsedAt! - a.n.lastUsedAt! || a.i - b.i)
  const unused = indexed.filter(x => x.n.lastUsedAt === undefined)
  return [...used, ...unused].slice(0, n).map(x => x.n)
}

/** 复制即使用：更新 lastUsedAt，不动数组顺序（收藏顺序由管理页维护） */
export function touchNote(notes: Note[], id: string, now = Date.now()): Note[] {
  return notes.map(n => (n.id === id ? { ...n, lastUsedAt: now } : n))
}

/** 上移/下移（dir = -1 | 1），数组顺序即收藏顺序 */
export function moveNote(notes: Note[], id: string, dir: -1 | 1): Note[] {
  return moveItem(notes, id, dir)
}
