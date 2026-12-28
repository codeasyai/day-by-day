/** 任务周期规则 —— 见 architecture spec，下次到期不落库、由规则现算 */
export interface TaskRule {
  kind: 'daily' | 'weekly'
  /** 到点时间（本地时区），'HH:MM' 升序去重，至少 1 个 */
  times: string[]
  /** weekly 生效：ISO 星期几，1=周一 … 7=周日 */
  weekdays?: number[]
  /** 跳过周末（周六、周日不出现） */
  workdaysOnly?: boolean
}

export interface Task {
  id: string
  name: string
  rule: TaskRule
  /** 关联网页，可多个，一键全开 */
  urls: string[]
  /** 备注（markdown），可大段 */
  notes?: string
  /** 停用后不进今日列表，不删数据 */
  enabled: boolean
  createdAt: number
}

/** 常用网页导航条目 —— 数组顺序即侧栏网格的排列顺序 */
export interface Site {
  id: string
  name: string
  url: string
  tags: string[]
  /**
   * 无痕条目：点击按需复用——同页无痕已开→聚焦；同站不同页→该无痕窗口里开新标签；否则新开窗口
   * （卡片悬停另有「新窗」「新标签」快捷按钮）。失败不静默回退普通打开；
   * normalize 读时缺省 false，旧数据/旧备份无需迁移。
   */
  incognito?: boolean
}

/** 常用命令收藏条目 —— 数组顺序即收藏顺序；侧栏「最近 5 个」按 lastUsedAt 现算 */
export interface Command {
  id: string
  name: string
  cmd: string
  tags: string[]
  /** 最近一次复制的毫秒时间戳；从未复制缺省（复制即「使用」） */
  lastUsedAt?: number
}

/** 便签条目 —— 数组顺序即收藏顺序；侧栏「最近 5 个」按 lastUsedAt 现算（同命令） */
export interface Note {
  id: string
  name: string
  /** 便签正文：多行纯文本，原样显示、点击复制 */
  content: string
  tags: string[]
  /** 最近一次复制的毫秒时间戳；从未复制缺省（复制即「使用」） */
  lastUsedAt?: number
}

/**
 * 完成/提醒的条目键：'YYYY-MM-DD#HH:MM' —— 打卡与提醒轮次都按时间点记。
 * 旧数据（'YYYY-MM-DD' 单时间点时代）由 storage.normalize 读时迁移。
 */
export type SlotKey = string

/** chrome.storage.local 里的全部数据（唯一真源） */
export interface DayAndDayData {
  tasks: Task[]
  /** 常用网页导航；normalize 读时旧数据补 [] */
  sites: Site[]
  /** 常用命令收藏；normalize 读时旧数据补 [] */
  commands: Command[]
  /** 便签；normalize 读时旧数据补 [] */
  notes: Note[]
  /** taskId -> SlotKey[]（哪天哪个时间点打了卡） */
  completions: Record<string, SlotKey[]>
  /** taskId -> SlotKey[]（最近一轮已提醒的时间点：同任务同时间点同天最多提醒一轮） */
  reminders?: Record<string, SlotKey[]>
  /** 最近一次提醒批次里的任务 id（通知点击时开链接用） */
  lastBatchIds?: string[]
  /** 提醒小窗的 window id（已开着则聚焦不重开） */
  panelWindowId?: number
}
