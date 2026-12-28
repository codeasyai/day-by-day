import { moveItem } from './nav'
import type { Command } from './types'

/**
 * 侧栏命令过滤：query 大小写不敏感地匹配名称/命令文本/标签；
 * tag 非空时先按标签精确筛，再叠加 query，两者取交集。
 */
export function filterCommands(commands: Command[], query: string, tag: string): Command[] {
  const q = query.trim().toLowerCase()
  return commands.filter(c => {
    if (tag !== '' && !c.tags.includes(tag)) return false
    if (q === '') return true
    return (
      c.name.toLowerCase().includes(q) ||
      c.cmd.toLowerCase().includes(q) ||
      c.tags.some(t => t.toLowerCase().includes(q))
    )
  })
}

/**
 * 侧栏默认视图：最近使用的 n 个（lastUsedAt 降序，同刻按收藏顺序；默认 5），
 * 空位用从未复制过的按收藏顺序补满——保证新收藏的命令能被看见。
 */
export function defaultCommands(commands: Command[], n = 5): Command[] {
  const indexed = commands.map((c, i) => ({ c, i }))
  const used = indexed
    .filter(x => x.c.lastUsedAt !== undefined)
    .sort((a, b) => b.c.lastUsedAt! - a.c.lastUsedAt! || a.i - b.i)
  const unused = indexed.filter(x => x.c.lastUsedAt === undefined)
  return [...used, ...unused].slice(0, n).map(x => x.c)
}

/** 复制即使用：更新 lastUsedAt，不动数组顺序（收藏顺序由管理页维护） */
export function touchCommand(commands: Command[], id: string, now = Date.now()): Command[] {
  return commands.map(c => (c.id === id ? { ...c, lastUsedAt: now } : c))
}

/** 上移/下移（dir = -1 | 1），数组顺序即收藏顺序 */
export function moveCommand(commands: Command[], id: string, dir: -1 | 1): Command[] {
  return moveItem(commands, id, dir)
}
