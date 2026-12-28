import type { Task, TaskRule } from './types'

/** 本地时区的 'YYYY-MM-DD' */
export function dateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** 打卡/提醒条目键：'YYYY-MM-DD#HH:MM' */
export function slotKey(day: string, time: string): string {
  return `${day}#${time}`
}

/** ISO 星期几：1=周一 … 7=周日 */
export function isoWeekday(d: Date): number {
  return d.getDay() === 0 ? 7 : d.getDay()
}

/** 这条规则在 date（本地时区的那一天）是否出现 */
export function occursOn(rule: TaskRule, date: Date): boolean {
  const wd = isoWeekday(date)
  const weekend = wd >= 6
  if (rule.kind === 'daily') {
    return rule.workdaysOnly ? !weekend : true
  }
  const set = rule.weekdays ?? []
  if (!set.includes(wd)) return false
  return rule.workdaysOnly ? !weekend : true
}

/** 'HH:MM' -> 时/分；非法输入按 0 点处理 */
export function parseTime(time: string): { h: number; m: number } {
  const [h, m] = time.split(':').map(Number)
  return { h: Number.isFinite(h) ? h! : 0, m: Number.isFinite(m) ? m! : 0 }
}

/** time 这个时间点在 date 那天的到点时刻（本地时区） */
export function occurrenceDueAt(time: string, date: Date): Date {
  const { h, m } = parseTime(time)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m, 0, 0)
}

export type TodayStatus = 'pending' | 'overdue' | 'done'

/** 时间点在 now 这一刻的状态（前提：任务今天出现） */
export function slotStatus(doneKeys: Set<string>, time: string, now: Date): TodayStatus {
  if (doneKeys.has(slotKey(dateKey(now), time))) return 'done'
  return now.getTime() >= occurrenceDueAt(time, now).getTime() ? 'overdue' : 'pending'
}

/** 今日任务行：同任务的未完成时间点合并为一行，勾选 = 完成最早一个 */
export interface TodayTaskRow {
  task: Task
  /** 未完成时间点升序；勾选打勾 slots[0] */
  slots: { time: string; status: 'pending' | 'overdue' }[]
}

/** 今日已完成行：同任务的已勾时间点合并为一行，时间点可单独点击取消 */
export interface TodayDoneRow {
  task: Task
  /** 已勾时间点升序；点单个时间 = 取消该时间点 */
  times: string[]
}

/** 今日视图：未完成/已完成都按任务合并成行（已完成行的时间点可精确取消） */
export interface TodayView {
  rows: TodayTaskRow[]
  done: TodayDoneRow[]
}

export function todayView(
  tasks: Task[],
  completions: Record<string, string[]>,
  now: Date,
): TodayView {
  const rows: TodayTaskRow[] = []
  const done: TodayDoneRow[] = []
  for (const task of tasks) {
    if (!task.enabled || !occursOn(task.rule, now)) continue
    const doneKeys = new Set(completions[task.id] ?? [])
    const slots: TodayTaskRow['slots'] = []
    const doneTimes: string[] = []
    for (const time of task.rule.times) {
      const status = slotStatus(doneKeys, time, now)
      if (status === 'done') doneTimes.push(time)
      else slots.push({ time, status })
    }
    if (slots.length > 0) rows.push({ task, slots })
    if (doneTimes.length > 0) done.push({ task, times: doneTimes })
  }
  // 任务行按最早未完成时间升序
  rows.sort(
    (a, b) =>
      occurrenceDueAt(a.slots[0]!.time, now).getTime() -
      occurrenceDueAt(b.slots[0]!.time, now).getTime(),
  )
  done.sort(
    (a, b) =>
      occurrenceDueAt(a.times[0]!, now).getTime() - occurrenceDueAt(b.times[0]!, now).getTime(),
  )
  return { rows, done }
}
