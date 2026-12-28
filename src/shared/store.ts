import { create } from 'zustand'
import { loadData, saveData, subscribeData } from './storage'
import { dateKey, slotKey } from './schedule'
import { moveSite as reorderSites } from './nav'
import { moveCommand as reorderCommands, touchCommand as stampCommand } from './commands'
import { moveNote as reorderNotes, touchNote as stampNote } from './notes'
import { mergeData, pruneCompletions, type BackupContent } from './backup'
import type { Command, DayAndDayData, Note, Site, Task } from './types'

export type TaskInput = Omit<Task, 'id' | 'createdAt'>
export type SiteInput = Omit<Site, 'id'>
export type CommandInput = Omit<Command, 'id'>
export type NoteInput = Omit<Note, 'id'>

/**
 * chrome.storage.local 是唯一真源，store 只是它的镜像：
 * 所有变更先写 storage，onChanged 事件回灌镜像（含本面自己写的），
 * 两个 UI 面因此天然同步。
 */
interface Store extends DayAndDayData {
  loaded: boolean
  init: () => Promise<void>
  addTask: (input: TaskInput) => Promise<void>
  updateTask: (id: string, patch: Partial<TaskInput>) => Promise<void>
  removeTask: (id: string) => Promise<void>
  /** 勾/取消勾一个时间点（默认今天） */
  toggleCompletion: (taskId: string, time: string, day?: string) => Promise<void>
  addSite: (input: SiteInput) => Promise<void>
  updateSite: (id: string, patch: Partial<SiteInput>) => Promise<void>
  removeSite: (id: string) => Promise<void>
  /** 上移/下移（dir = -1 | 1），数组顺序即侧栏展示顺序 */
  moveSite: (id: string, dir: -1 | 1) => Promise<void>
  addCommand: (input: CommandInput) => Promise<void>
  updateCommand: (id: string, patch: Partial<CommandInput>) => Promise<void>
  removeCommand: (id: string) => Promise<void>
  /** 上移/下移（dir = -1 | 1），数组顺序即收藏顺序 */
  moveCommand: (id: string, dir: -1 | 1) => Promise<void>
  /** 复制即使用：记录 lastUsedAt，侧栏「最近使用」据此现算 */
  touchCommand: (id: string) => Promise<void>
  addNote: (input: NoteInput) => Promise<void>
  updateNote: (id: string, patch: Partial<NoteInput>) => Promise<void>
  removeNote: (id: string) => Promise<void>
  /** 上移/下移（dir = -1 | 1），数组顺序即收藏顺序 */
  moveNote: (id: string, dir: -1 | 1) => Promise<void>
  /** 复制即使用：记录 lastUsedAt，侧栏「最近使用」据此现算 */
  touchNote: (id: string) => Promise<void>
  /** 导入备份：replace = 文件为准全量替换；merge = 追加不重复条目、打卡并集 */
  applyImported: (backup: BackupContent, mode: 'replace' | 'merge') => Promise<void>
}

/**
 * 只挑数据字段组装写盘对象：既有字段（reminders/lastBatchIds/panelWindowId）
 * 必须随每次写入带上，否则会把 SW 记的去重状态抹掉；
 * loaded 与动作函数不进 storage。
 */
function dataOf(s: Store): DayAndDayData {
  return {
    tasks: s.tasks,
    completions: s.completions,
    sites: s.sites,
    commands: s.commands,
    notes: s.notes,
    ...(s.reminders === undefined ? {} : { reminders: s.reminders }),
    ...(s.lastBatchIds === undefined ? {} : { lastBatchIds: s.lastBatchIds }),
    ...(s.panelWindowId === undefined ? {} : { panelWindowId: s.panelWindowId }),
  }
}

export const useStore = create<Store>((set, get) => ({
  tasks: [],
  completions: {},
  sites: [],
  commands: [],
  notes: [],
  loaded: false,

  init: async () => {
    if (get().loaded) return
    set({ ...(await loadData()), loaded: true })
    subscribeData(data => set({ ...data, loaded: true }))
  },

  addTask: async input => {
    const task: Task = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    }
    await saveData({ ...dataOf(get()), tasks: [...get().tasks, task] })
  },

  updateTask: async (id, patch) => {
    const tasks = get().tasks.map(t => (t.id === id ? { ...t, ...patch } : t))
    await saveData({ ...dataOf(get()), tasks })
  },

  removeTask: async id => {
    const completions = { ...get().completions }
    delete completions[id]
    await saveData({ ...dataOf(get()), tasks: get().tasks.filter(t => t.id !== id), completions })
  },

  toggleCompletion: async (taskId, time, day) => {
    const key = slotKey(day ?? dateKey(new Date()), time)
    const cur = get().completions[taskId] ?? []
    const next = cur.includes(key) ? cur.filter(x => x !== key) : [...cur, key].sort()
    await saveData({
      ...dataOf(get()),
      completions: { ...get().completions, [taskId]: next },
    })
  },

  addSite: async input => {
    const site: Site = { ...input, id: crypto.randomUUID() }
    await saveData({ ...dataOf(get()), sites: [...get().sites, site] })
  },

  updateSite: async (id, patch) => {
    const sites = get().sites.map(s => (s.id === id ? { ...s, ...patch } : s))
    await saveData({ ...dataOf(get()), sites })
  },

  removeSite: async id => {
    await saveData({ ...dataOf(get()), sites: get().sites.filter(s => s.id !== id) })
  },

  moveSite: async (id, dir) => {
    await saveData({ ...dataOf(get()), sites: reorderSites(get().sites, id, dir) })
  },

  addCommand: async input => {
    const command: Command = { ...input, id: crypto.randomUUID() }
    await saveData({ ...dataOf(get()), commands: [...get().commands, command] })
  },

  updateCommand: async (id, patch) => {
    const commands = get().commands.map(c => (c.id === id ? { ...c, ...patch } : c))
    await saveData({ ...dataOf(get()), commands })
  },

  removeCommand: async id => {
    await saveData({ ...dataOf(get()), commands: get().commands.filter(c => c.id !== id) })
  },

  moveCommand: async (id, dir) => {
    await saveData({ ...dataOf(get()), commands: reorderCommands(get().commands, id, dir) })
  },

  touchCommand: async id => {
    await saveData({ ...dataOf(get()), commands: stampCommand(get().commands, id) })
  },

  addNote: async input => {
    const note: Note = { ...input, id: crypto.randomUUID() }
    await saveData({ ...dataOf(get()), notes: [...get().notes, note] })
  },

  updateNote: async (id, patch) => {
    const notes = get().notes.map(n => (n.id === id ? { ...n, ...patch } : n))
    await saveData({ ...dataOf(get()), notes })
  },

  removeNote: async id => {
    await saveData({ ...dataOf(get()), notes: get().notes.filter(n => n.id !== id) })
  },

  moveNote: async (id, dir) => {
    await saveData({ ...dataOf(get()), notes: reorderNotes(get().notes, id, dir) })
  },

  touchNote: async id => {
    await saveData({ ...dataOf(get()), notes: stampNote(get().notes, id) })
  },

  // 两种模式都经 dataOf() 全量写盘：SW 记的 reminders/lastBatchIds/panelWindowId
  // 必须原样保留——replace 若清空 reminders，今天已过点未提醒的时间点会在下个
  // tick 全部补弹通知+小窗（unremindedDueSlots 语义）。
  // 文件只含配置：打卡记录留在本机——replace 仅清理被换掉任务的打卡（对齐 removeTask），
  // merge 完全不动（dataOf 原样带回）。
  applyImported: async (backup, mode) => {
    const s = get()
    const content =
      mode === 'replace'
        ? {
            tasks: backup.tasks,
            sites: backup.sites,
            commands: backup.commands,
            notes: backup.notes,
            completions: pruneCompletions(s.completions, new Set(backup.tasks.map(t => t.id))),
          }
        : mergeData({ tasks: s.tasks, sites: s.sites, commands: s.commands, notes: s.notes }, backup)
    await saveData({ ...dataOf(s), ...content })
  },
}))
