import type { Site } from './types'

/**
 * 侧栏导航过滤：query 大小写不敏感地匹配名称/网址/标签；
 * tag 非空时先按标签精确筛，再叠加 query，两者取交集。
 */
export function filterSites(sites: Site[], query: string, tag: string): Site[] {
  const q = query.trim().toLowerCase()
  return sites.filter(s => {
    if (tag !== '' && !s.tags.includes(tag)) return false
    if (q === '') return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.url.toLowerCase().includes(q) ||
      s.tags.some(t => t.toLowerCase().includes(q))
    )
  })
}

/** 侧栏 chip 条用：全部标签去重，保留首次出现顺序（网页与命令条目通用） */
export function collectTags(items: { tags: string[] }[]): string[] {
  const seen = new Set<string>()
  for (const s of items) for (const t of s.tags) seen.add(t)
  return [...seen]
}

/** 上移/下移的纯函数（dir = -1 | 1）：越界或找不到时原样返回；数组顺序即展示顺序（网页与命令条目通用） */
export function moveItem<T extends { id: string }>(items: T[], id: string, dir: -1 | 1): T[] {
  const i = items.findIndex(s => s.id === id)
  const j = i + dir
  if (i === -1 || j < 0 || j >= items.length) return [...items]
  const next = [...items]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next
}

/** 网页上移/下移：数组顺序即展示顺序 */
export function moveSite(sites: Site[], id: string, dir: -1 | 1): Site[] {
  return moveItem(sites, id, dir)
}

/** 管理页标签输入：逗号/中文逗号/顿号/空白分隔，trim 去空去重 */
export function parseTags(raw: string): string[] {
  return [...new Set(raw.split(/[,，、\s]+/).map(t => t.trim()).filter(t => t !== ''))]
}

const LETTER_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#0d9488', '#dc2626', '#db2777']

/** favicon 取不到时的首字色块底色：按首字符码点确定性取色，同名永远同色 */
export function letterColor(name: string): string {
  const code = name.trim().codePointAt(0) ?? 0
  return LETTER_COLORS[code % LETTER_COLORS.length]!
}

/** 卡片标签徽标配色：淡色底＋同色系深字（药丸徽标，见 sidepanel.css .tag-badge） */
export type TagColor = { bg: string; fg: string }

const TAG_COLORS: TagColor[] = [
  { bg: '#eff6ff', fg: '#2563eb' }, // 蓝
  { bg: '#ecfdf5', fg: '#059669' }, // 绿
  { bg: '#fffbeb', fg: '#b45309' }, // 琥珀
  { bg: '#f5f3ff', fg: '#7c3aed' }, // 紫
  { bg: '#f0fdfa', fg: '#0d9488' }, // 青
  { bg: '#fdf2f8', fg: '#db2777' }, // 粉
]

/** 标签徽标确定性取色：整串哈希，同一标签永远同色（整串而非首字，避免同首字标签撞色） */
export function tagColor(tag: string): TagColor {
  let h = 0
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) | 0
  return TAG_COLORS[Math.abs(h) % TAG_COLORS.length]!
}
