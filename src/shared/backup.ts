import { normalize } from './storage'
import type { Command, DayAndDayData, Note, Site, Task } from './types'

/**
 * 备份文件内容 = 管理页配置（任务 + 常用网页 + 常用命令 + 便签）。
 * 打卡记录是本机历史不是配置：不进文件（分享干净），导入也不覆盖本机打卡。
 * SW 运行时状态（reminders/lastBatchIds/panelWindowId）同样不进文件。
 * lastUsedAt 随命令/便签进文件——它决定侧栏默认展示，属于配置而非历史流水。
 */
export interface BackupContent {
  tasks: Task[]
  sites: Site[]
  commands: Command[]
  notes: Note[]
}

/** 备份文件结构：带 app 标记防误导入别的 JSON */
export interface BackupFile {
  app: 'day-and-day'
  version: 1
  exportedAt: string // ISO 时间
  data: BackupContent
}

export interface ParsedBackup extends BackupContent {
  exportedAt?: string
}

export type ParseResult = { ok: true; backup: ParsedBackup } | { ok: false; error: string }

/** 组装备份文件：只挑配置字段 */
export function exportPayload(
  data: Pick<DayAndDayData, 'tasks' | 'sites' | 'commands' | 'notes'>,
  exportedAt: Date = new Date(),
): BackupFile {
  return {
    app: 'day-and-day',
    // version 保持 1：commands/notes 为可选新增字段——旧版本扩展读新备份只是少命令少便签不报错
    // （normalize 忽略未知字段），新版本读旧备份 commands/notes 读作 []；bump 反而要双格式兼容。
    version: 1,
    exportedAt: exportedAt.toISOString(),
    data: {
      tasks: data.tasks,
      sites: data.sites,
      commands: data.commands,
      notes: data.notes,
    },
  }
}

/**
 * 解析导入的文件文本：JSON.parse → 校验 app 标记 → 过 normalize()
 * （复用现有容错：坏条目丢弃、旧单 time 迁移）。
 * 早期版本的全量备份文件带 completions 字段——按新语义忽略（打卡只存本机）。
 */
export function parseBackupFile(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: '不是有效的 JSON 文件' }
  }
  if (typeof raw !== 'object' || raw === null) return { ok: false, error: '不是有效的 JSON 文件' }
  const x = raw as { app?: unknown; exportedAt?: unknown; data?: unknown }
  if (x.app !== 'day-and-day') {
    return { ok: false, error: '不是 day-and-day 的备份文件（缺少格式标记）' }
  }
  const data = normalize(x.data)
  return {
    ok: true,
    backup: {
      tasks: data.tasks,
      sites: data.sites,
      commands: data.commands,
      notes: data.notes,
      ...(typeof x.exportedAt === 'string' ? { exportedAt: x.exportedAt } : {}),
    },
  }
}

/**
 * 合并：任务/网页/命令/便签按 id 去重追加——现有的在前、顺序不动，文件里多出来的按序补尾。
 * 不动现有条目内容（同 id 跳过，不覆盖）；打卡记录不在文件里，调用方不必碰。
 */
export function mergeData(current: BackupContent, imported: BackupContent): BackupContent {
  const taskIds = new Set(current.tasks.map(t => t.id))
  const tasks = [...current.tasks, ...imported.tasks.filter(t => !taskIds.has(t.id))]
  const siteIds = new Set(current.sites.map(s => s.id))
  const sites = [...current.sites, ...imported.sites.filter(s => !siteIds.has(s.id))]
  const commandIds = new Set(current.commands.map(c => c.id))
  const commands = [...current.commands, ...imported.commands.filter(c => !commandIds.has(c.id))]
  const noteIds = new Set(current.notes.map(n => n.id))
  const notes = [...current.notes, ...imported.notes.filter(n => !noteIds.has(n.id))]
  return { tasks, sites, commands, notes }
}

/**
 * 替换导入后修剪打卡记录：保留替换后仍存在任务的打卡（对齐 removeTask 清打卡的
 * 既有行为），被换掉的任务条目一并移除。
 */
export function pruneCompletions(
  completions: Record<string, string[]>,
  taskIds: ReadonlySet<string>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [id, keys] of Object.entries(completions)) {
    if (!taskIds.has(id) || keys.length === 0) continue
    out[id] = keys
  }
  return out
}

/** day-and-day-backup-2025-12-10-1530.json */
export function backupFileName(now: Date = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `day-and-day-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`
}

/** 导出时间的本地展示文案：2025-12-10 15:30 */
export function formatExportedAt(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
