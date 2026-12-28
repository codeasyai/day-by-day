import type { Command, DayAndDayData, Note, Site, Task, TaskRule } from './types'
import { createDemoData } from './demo'

const KEY = 'day-by-day'
const LEGACY_KEY = 'day-and-day'

/** Move existing user data to the canonical key before any reads or writes. */
async function readCanonicalData(): Promise<unknown> {
  const stored = await chrome.storage.local.get([KEY, LEGACY_KEY])
  if (stored[KEY] !== undefined) {
    if (stored[LEGACY_KEY] !== undefined) await chrome.storage.local.remove(LEGACY_KEY)
    return stored[KEY]
  }
  if (stored[LEGACY_KEY] === undefined) return undefined

  // Write the new key first; only remove the old key after the copy succeeds.
  await chrome.storage.local.set({ [KEY]: stored[LEGACY_KEY] })
  await chrome.storage.local.remove(LEGACY_KEY)
  return stored[LEGACY_KEY]
}

const TIME_RE = /^\d{2}:\d{2}$/

export async function loadData(): Promise<DayAndDayData> {
  return normalize(await readCanonicalData())
}

export async function saveData(data: DayAndDayData): Promise<void> {
  await chrome.storage.local.set({ [KEY]: data })
}

/** Seed sample content only when Chrome confirms this is a brand-new local profile. */
export async function initializeDemoDataIfEmpty(
  browserLanguage: string,
  now: Date = new Date(),
): Promise<boolean> {
  if ((await readCanonicalData()) !== undefined) return false
  await saveData(createDemoData(browserLanguage, now))
  return true
}

/** storage.onChanged 订阅：sidepanel、panel、options 各面实时互相同步 */
export function subscribeData(cb: (data: DayAndDayData) => void): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area === 'local' && changes[KEY]) cb(normalize(changes[KEY]?.newValue))
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}

/**
 * 容错读取 + 读时迁移（坏数据丢条不丢库；storage 自有，无外部写入方）：
 * - 旧单时间 `rule.time` → `times: [time]`
 * - 旧按天完成/提醒条目 'YYYY-MM-DD' → 'YYYY-MM-DD#当时的唯一时间'
 * 首次任意写入即把迁移后的形态持久化。
 */
export function normalize(raw: unknown): DayAndDayData {
  const r: Partial<DayAndDayData> =
    typeof raw === 'object' && raw !== null ? (raw as Partial<DayAndDayData>) : {}

  const tasks: Task[] = []
  for (const t of Array.isArray(r.tasks) ? r.tasks : []) {
    const task = normalizeTask(t)
    if (task) tasks.push(task)
  }
  // 迁移旧按天条目需要知道该任务当时的（唯一）时间点
  const firstTime = new Map(tasks.map(t => [t.id, t.rule.times[0] ?? '00:00']))

  const completions = normalizeSlotMap(r.completions, firstTime)
  const reminders = normalizeSlotMap(r.reminders, firstTime)
  const lastBatchIds = Array.isArray(r.lastBatchIds)
    ? r.lastBatchIds.filter((x): x is string => typeof x === 'string')
    : []
  const panelWindowId = typeof r.panelWindowId === 'number' ? r.panelWindowId : undefined
  const sites = (Array.isArray(r.sites) ? r.sites : []).flatMap(s => {
    const site = normalizeSite(s)
    return site === null ? [] : [site]
  })
  const commands = (Array.isArray(r.commands) ? r.commands : []).flatMap(c => {
    const command = normalizeCommand(c)
    return command === null ? [] : [command]
  })
  const notes = (Array.isArray(r.notes) ? r.notes : []).flatMap(n => {
    const note = normalizeNote(n)
    return note === null ? [] : [note]
  })
  return {
    tasks,
    completions,
    reminders,
    lastBatchIds,
    sites,
    commands,
    notes,
    ...(panelWindowId === undefined ? {} : { panelWindowId }),
  }
}

/** 校验便签条目：坏条目丢弃不丢库；tags trim 去空去重；lastUsedAt 非有限数字丢弃（缺省=从未使用） */
function normalizeNote(n: unknown): Note | null {
  if (typeof n !== 'object' || n === null) return null
  const x = n as Partial<Note>
  if (typeof x.id !== 'string' || x.id === '') return null
  if (typeof x.name !== 'string' || x.name === '') return null
  if (typeof x.content !== 'string' || x.content === '') return null
  const tags = Array.isArray(x.tags)
    ? [...new Set(x.tags.filter((t): t is string => typeof t === 'string').map(t => t.trim()).filter(t => t !== ''))]
    : []
  const lastUsedAt =
    typeof x.lastUsedAt === 'number' && Number.isFinite(x.lastUsedAt) ? x.lastUsedAt : undefined
  return {
    id: x.id,
    name: x.name,
    content: x.content,
    tags,
    ...(lastUsedAt === undefined ? {} : { lastUsedAt }),
  }
}

/** 校验常用命令条目：坏条目丢弃不丢库；tags trim 去空去重；lastUsedAt 非有限数字丢弃（缺省=从未使用） */
function normalizeCommand(c: unknown): Command | null {
  if (typeof c !== 'object' || c === null) return null
  const x = c as Partial<Command>
  if (typeof x.id !== 'string' || x.id === '') return null
  if (typeof x.name !== 'string' || x.name === '') return null
  if (typeof x.cmd !== 'string' || x.cmd === '') return null
  const tags = Array.isArray(x.tags)
    ? [...new Set(x.tags.filter((t): t is string => typeof t === 'string').map(t => t.trim()).filter(t => t !== ''))]
    : []
  const lastUsedAt =
    typeof x.lastUsedAt === 'number' && Number.isFinite(x.lastUsedAt) ? x.lastUsedAt : undefined
  return {
    id: x.id,
    name: x.name,
    cmd: x.cmd,
    tags,
    ...(lastUsedAt === undefined ? {} : { lastUsedAt }),
  }
}

/** 校验常用网页条目：坏条目丢弃不丢库；tags trim 去空去重；incognito 恒为布尔（缺省 false）。
 * 曾短暂存在的 incognitoMode 字段（每条目三选一方案，已作废）读时忽略，下次写盘自然清除 */
function normalizeSite(s: unknown): Site | null {
  if (typeof s !== 'object' || s === null) return null
  const x = s as Partial<Site>
  if (typeof x.id !== 'string' || x.id === '') return null
  if (typeof x.name !== 'string' || x.name === '') return null
  if (typeof x.url !== 'string' || x.url === '') return null
  const tags = Array.isArray(x.tags)
    ? [...new Set(x.tags.filter((t): t is string => typeof t === 'string').map(t => t.trim()).filter(t => t !== ''))]
    : []
  return { id: x.id, name: x.name, url: x.url, tags, incognito: Boolean(x.incognito) }
}

/**
 * Record<taskId, SlotKey[]>：条目 'YYYY-MM-DD#HH:MM'；去重排序。
 * 旧形态条目 'YYYY-MM-DD'（无 #）补上该任务的第一个时间点。
 */
function normalizeSlotMap(
  raw: unknown,
  firstTime: Map<string, string>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  if (typeof raw !== 'object' || raw === null) return out
  for (const [id, arr] of Object.entries(raw as Record<string, unknown>)) {
    // 旧 reminders 是单字符串（Record<taskId, day>），兼容为单条数组
    const list = Array.isArray(arr) ? arr : typeof arr === 'string' ? [arr] : null
    if (list === null) continue
    const keys = new Set<string>()
    for (const x of list) {
      if (typeof x !== 'string' || x === '') continue
      keys.add(x.includes('#') ? x : `${x}#${firstTime.get(id) ?? '00:00'}`)
    }
    if (keys.size > 0) out[id] = [...keys].sort()
  }
  return out
}

function normalizeTask(t: unknown): Task | null {
  if (typeof t !== 'object' || t === null) return null
  const x = t as Partial<Task> & { time?: unknown }
  if (typeof x.id !== 'string' || typeof x.name !== 'string') return null
  const rule = normalizeRule(x.rule)
  if (rule === null) return null
  if (!Array.isArray(x.urls) || !x.urls.every(u => typeof u === 'string')) return null
  if (typeof x.enabled !== 'boolean' || typeof x.createdAt !== 'number') return null
  return {
    id: x.id,
    name: x.name,
    rule,
    urls: x.urls,
    ...(typeof x.notes === 'string' && x.notes !== '' ? { notes: x.notes } : {}),
    enabled: x.enabled,
    createdAt: x.createdAt,
  }
}

/** 校验并迁移规则：times 数组，或旧单 time；产出升序去重的时间点 */
function normalizeRule(r: unknown): TaskRule | null {
  if (typeof r !== 'object' || r === null) return null
  const x = r as Partial<TaskRule> & { time?: unknown }
  if (x.kind !== 'daily' && x.kind !== 'weekly') return null
  const rawTimes = Array.isArray(x.times)
    ? x.times.filter((t): t is string => typeof t === 'string' && TIME_RE.test(t))
    : typeof x.time === 'string' && TIME_RE.test(x.time)
      ? [x.time]
      : []
  if (rawTimes.length === 0) return null
  const times = [...new Set(rawTimes)].sort()
  if (x.weekdays !== undefined) {
    if (
      !Array.isArray(x.weekdays) ||
      !x.weekdays.every(d => Number.isInteger(d) && d >= 1 && d <= 7)
    ) {
      return null
    }
  }
  if (x.workdaysOnly !== undefined && typeof x.workdaysOnly !== 'boolean') return null
  return {
    kind: x.kind,
    times,
    ...(x.kind === 'weekly' && x.weekdays !== undefined ? { weekdays: x.weekdays } : {}),
    ...(x.workdaysOnly ? { workdaysOnly: true } : {}),
  }
}
