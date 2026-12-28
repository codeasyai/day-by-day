import type { DayAndDayData, Task } from './types'
import { dateKey, occursOn, occurrenceDueAt, slotKey } from './schedule'

/**
 * 任务当前"已过点、未勾、今天还没提醒"的时间点（slotKey 形态）。
 * 「同任务同时间点同天最多提醒一轮」由 reminders 记录保证。
 */
export function unremindedDueSlots(task: Task, data: DayAndDayData, now: Date): string[] {
  if (!task.enabled || !occursOn(task.rule, now)) return []
  const day = dateKey(now)
  const done = new Set(data.completions[task.id] ?? [])
  const reminded = new Set(data.reminders?.[task.id] ?? [])
  return task.rule.times
    .filter(time => {
      if (now.getTime() < occurrenceDueAt(time, now).getTime()) return false
      const key = slotKey(day, time)
      return !done.has(key) && !reminded.has(key)
    })
    .map(time => slotKey(day, time))
}

/** 到点待提醒的任务：存在上述时间点即入批 */
export function dueForReminder(data: DayAndDayData, now: Date): Task[] {
  return data.tasks.filter(t => unremindedDueSlots(t, data, now).length > 0)
}

/** 今日未完成时间点数 = 角标数字；清零角标消失 */
export function pendingTodayCount(data: DayAndDayData, now: Date): number {
  const day = dateKey(now)
  let n = 0
  for (const t of data.tasks) {
    if (!t.enabled || !occursOn(t.rule, now)) continue
    const done = new Set(data.completions[t.id] ?? [])
    n += t.rule.times.filter(time => !done.has(slotKey(day, time))).length
  }
  return n
}
