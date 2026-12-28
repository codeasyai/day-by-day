import { describe, expect, it } from 'vitest'
import { dueForReminder, pendingTodayCount, unremindedDueSlots } from './reminders'
import type { DayAndDayData, Task, TaskRule } from './types'

function task(id: string, rule: TaskRule, overrides: Partial<Task> = {}): Task {
  return { id, name: id, rule, urls: [], enabled: true, createdAt: 0, ...overrides }
}

const daily11 = { kind: 'daily', times: ['11:00'] } as const satisfies TaskRule
const dailySlots = { kind: 'daily', times: ['11:00', '16:00', '19:00'] } as const satisfies TaskRule

function data(over: Partial<DayAndDayData> = {}): DayAndDayData {
  return {
    tasks: [],
    completions: {},
    sites: [],
    commands: [],
    notes: [],
    reminders: {},
    lastBatchIds: [],
    ...over,
  }
}

describe('unremindedDueSlots', () => {
  it('返回已过点、未勾、未提醒的时间点键', () => {
    const d = data({ tasks: [task('a', dailySlots)] })
    expect(unremindedDueSlots(d.tasks[0]!, d, new Date(2024, 0, 2, 17, 0))).toEqual([
      '2024-01-02#11:00',
      '2024-01-02#16:00',
    ])
  })
  it('该时间点已勾/已提醒则排除', () => {
    const d = data({
      tasks: [task('a', dailySlots)],
      completions: { a: ['2024-01-02#11:00'] },
      reminders: { a: ['2024-01-02#16:00'] },
    })
    expect(unremindedDueSlots(d.tasks[0]!, d, new Date(2024, 0, 2, 17, 0))).toEqual([])
  })
})

describe('dueForReminder', () => {
  it('到点、未勾、未提醒过 → 待提醒', () => {
    const d = data({ tasks: [task('a', daily11)] })
    expect(dueForReminder(d, new Date(2024, 0, 2, 11, 0))).toHaveLength(1)
    expect(dueForReminder(d, new Date(2024, 0, 2, 15, 0))).toHaveLength(1)
  })
  it('到点前不算', () => {
    const d = data({ tasks: [task('a', daily11)] })
    expect(dueForReminder(d, new Date(2024, 0, 2, 10, 59))).toHaveLength(0)
  })
  it('该时间点今天已提醒过 → 同一时间点同天不再提醒', () => {
    const d = data({ tasks: [task('a', daily11)], reminders: { a: ['2024-01-02#11:00'] } })
    expect(dueForReminder(d, new Date(2024, 0, 2, 15, 0))).toHaveLength(0)
  })
  it('多时间点：勾掉 11:00 并提醒过，16:00 到点仍提醒', () => {
    const d = data({
      tasks: [task('a', dailySlots)],
      completions: { a: ['2024-01-02#11:00'] },
      reminders: { a: ['2024-01-02#11:00'] },
    })
    expect(dueForReminder(d, new Date(2024, 0, 2, 16, 0))).toHaveLength(1)
  })
  it('多时间点：两个时间点都过点未提醒 → 一批提醒（不重复入列）', () => {
    const d = data({ tasks: [task('a', dailySlots)] })
    const due = dueForReminder(d, new Date(2024, 0, 2, 17, 0))
    expect(due).toHaveLength(1)
    expect(unremindedDueSlots(due[0]!, d, new Date(2024, 0, 2, 17, 0))).toHaveLength(2)
  })
  it('昨天提醒过 → 今天重新算（次日再提醒）', () => {
    const d = data({ tasks: [task('a', daily11)], reminders: { a: ['2024-01-01#11:00'] } })
    expect(dueForReminder(d, new Date(2024, 0, 2, 11, 0))).toHaveLength(1)
  })
  it('今天已勾（该时间点）→ 不提醒', () => {
    const d = data({ tasks: [task('a', daily11)], completions: { a: ['2024-01-02#11:00'] } })
    expect(dueForReminder(d, new Date(2024, 0, 2, 12, 0))).toHaveLength(0)
  })
  it('停用或不出现的任务不提醒', () => {
    const off = task('off', daily11, { enabled: false })
    const weekly = task('w', { kind: 'weekly', times: ['11:00'], weekdays: [2] })
    const d = data({ tasks: [off, weekly] })
    expect(dueForReminder(d, new Date(2024, 0, 3, 12, 0))).toHaveLength(0) // 周三
  })
  it("过点未勾未提醒仍算待提醒（浏览器重开的“不补弹”抑制由 SW 启动时做，不影响纯判定）", () => {
    const d = data({ tasks: [task('a', daily11)] })
    expect(dueForReminder(d, new Date(2024, 0, 2, 23, 0))).toHaveLength(1)
  })
})

describe('pendingTodayCount', () => {
  it('按时间点计数：勾掉其中一点只减一', () => {
    const d = data({
      tasks: [task('a', dailySlots), task('c', daily11, { enabled: false })],
      completions: { a: ['2024-01-02#11:00'] },
    })
    expect(pendingTodayCount(d, new Date(2024, 0, 2, 8, 0))).toBe(2) // 16:00、19:00
  })
  it('不出现的任务不计', () => {
    const d = data({
      tasks: [task('w', { kind: 'weekly', times: ['11:00'], weekdays: [3] })],
    })
    expect(pendingTodayCount(d, new Date(2024, 0, 2, 8, 0))).toBe(0) // 周二
  })
})
