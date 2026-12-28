import { describe, expect, it } from 'vitest'
import {
  dateKey,
  isoWeekday,
  occurrenceDueAt,
  occursOn,
  parseTime,
  slotKey,
  slotStatus,
  todayView,
} from './schedule'
import type { Task, TaskRule } from './types'

// 2024-01-01 是周一；2024-01-06 周六、01-07 周日；2024-12-31 周二；2025-01-01 周三
function task(rule: Task['rule'], overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    name: '检查团队日清',
    rule,
    urls: ['https://board.example.com'],
    enabled: true,
    createdAt: 0,
    ...overrides,
  }
}

describe('dateKey / isoWeekday / slotKey', () => {
  it('生成本地 YYYY-MM-DD', () => {
    expect(dateKey(new Date(2024, 0, 2))).toBe('2024-01-02')
    expect(dateKey(new Date(2024, 11, 31))).toBe('2024-12-31')
  })
  it('ISO 星期：周一=1，周日=7', () => {
    expect(isoWeekday(new Date(2024, 0, 1))).toBe(1)
    expect(isoWeekday(new Date(2024, 0, 6))).toBe(6)
    expect(isoWeekday(new Date(2024, 0, 7))).toBe(7)
  })
  it('slotKey 拼 日#时间', () => {
    expect(slotKey('2024-01-02', '11:00')).toBe('2024-01-02#11:00')
  })
})

describe('occursOn', () => {
  it('每天规则：任意一天都出现（含周末）', () => {
    const rule: TaskRule = { kind: 'daily', times: ['11:00'] }
    expect(occursOn(rule, new Date(2024, 0, 1))).toBe(true)
    expect(occursOn(rule, new Date(2024, 0, 6))).toBe(true)
  })
  it('每天 + 仅工作日：跳过周末', () => {
    const rule: TaskRule = { kind: 'daily', times: ['11:00'], workdaysOnly: true }
    expect(occursOn(rule, new Date(2024, 0, 5))).toBe(true) // 周五
    expect(occursOn(rule, new Date(2024, 0, 6))).toBe(false) // 周六
    expect(occursOn(rule, new Date(2024, 0, 7))).toBe(false) // 周日
  })
  it('每周规则：只在指定星期出现', () => {
    const rule: TaskRule = { kind: 'weekly', times: ['14:00'], weekdays: [2] }
    expect(occursOn(rule, new Date(2024, 0, 2))).toBe(true) // 周二
    expect(occursOn(rule, new Date(2024, 0, 3))).toBe(false)
    expect(occursOn(rule, new Date(2024, 0, 9))).toBe(true) // 下周二
  })
  it('每周 + 仅工作日：即使勾了周末也不出现', () => {
    const rule: TaskRule = { kind: 'weekly', times: ['10:00'], weekdays: [6], workdaysOnly: true }
    expect(occursOn(rule, new Date(2024, 0, 6))).toBe(false) // 周六被工作日规则拦下
  })
  it('跨月跨年边界照常判定', () => {
    const rule: TaskRule = { kind: 'weekly', times: ['09:00'], weekdays: [3] }
    expect(occursOn(rule, new Date(2024, 11, 31))).toBe(false) // 周二
    expect(occursOn(rule, new Date(2025, 0, 1))).toBe(true) // 周三
  })
})

describe('parseTime / occurrenceDueAt', () => {
  it('解析 HH:MM', () => {
    expect(parseTime('11:00')).toEqual({ h: 11, m: 0 })
    expect(parseTime('23:59')).toEqual({ h: 23, m: 59 })
  })
  it('非法输入按 0 点处理', () => {
    expect(parseTime('bad')).toEqual({ h: 0, m: 0 })
  })
  it('到点时刻落在当天本地时间', () => {
    const due = occurrenceDueAt('11:00', new Date(2024, 0, 2))
    expect(due).toEqual(new Date(2024, 0, 2, 11, 0, 0, 0))
  })
})

describe('slotStatus（按时间点）', () => {
  const now = new Date(2024, 0, 2, 12) // 2024-01-02 周二 12:00

  it('到点前 pending，到点及之后 overdue（含恰好到点）', () => {
    expect(slotStatus(new Set(), '13:00', now)).toBe('pending')
    expect(slotStatus(new Set(), '11:00', now)).toBe('overdue')
    expect(slotStatus(new Set(), '12:00', now)).toBe('overdue')
  })
  it('该时间点已勾返回 done；别的时间点的勾不影响它', () => {
    expect(slotStatus(new Set(['2024-01-02#11:00']), '11:00', now)).toBe('done')
    expect(slotStatus(new Set(['2024-01-02#11:00']), '16:00', now)).toBe('pending')
  })
  it('昨天的勾不算今天', () => {
    expect(slotStatus(new Set(['2024-01-01#11:00']), '11:00', now)).toBe('overdue')
  })
})

describe('todayView（同任务未完成/已完成都合并一行）', () => {
  it('多时间点任务未完成合并成一行，各自状态', () => {
    const t = task({ kind: 'daily', times: ['11:00', '16:00', '19:00'] })
    const view = todayView([t], {}, new Date(2024, 0, 2, 12))
    expect(view.rows).toHaveLength(1)
    expect(view.rows[0]!.task.id).toBe('t1')
    expect(view.rows[0]!.slots).toEqual([
      { time: '11:00', status: 'overdue' },
      { time: '16:00', status: 'pending' },
      { time: '19:00', status: 'pending' },
    ])
    expect(view.done).toHaveLength(0)
  })
  it('勾掉的时间点沉入 done 区（同任务合并一行、时间点升序），其余留在行内', () => {
    const t = task({ kind: 'daily', times: ['11:00', '16:00', '19:00'] })
    const view = todayView([t], { t1: ['2024-01-02#16:00', '2024-01-02#11:00'] }, new Date(2024, 0, 2, 12))
    expect(view.rows[0]!.slots).toEqual([{ time: '19:00', status: 'pending' }])
    expect(view.done).toEqual([{ task: t, times: ['11:00', '16:00'] }])
  })
  it('任务行按最早未完成时间升序；done 区按时间升序', () => {
    const early = task({ kind: 'daily', times: ['09:00', '22:00'] }, { id: 'early', name: '早' })
    const late = task({ kind: 'daily', times: ['10:00'] }, { id: 'late', name: '晚' })
    const view = todayView(
      [late, early],
      { late: ['2024-01-02#10:00'], early: ['2024-01-02#09:00'] },
      new Date(2024, 0, 2, 12),
    )
    expect(view.rows.map(r => r.task.id)).toEqual(['early']) // late 全勾，只剩 early 的 22:00
    expect(view.rows[0]!.slots).toEqual([{ time: '22:00', status: 'pending' }])
    expect(view.done.map(d => `${d.task.id}@${d.times[0]}`)).toEqual(['early@09:00', 'late@10:00'])
    expect(view.done.map(d => d.times)).toEqual([['09:00'], ['10:00']])
  })
  it('全勾的任务不出行、只进 done；停用/不出现的任务不出现', () => {
    const t = task({ kind: 'daily', times: ['11:00'] })
    const off = task({ kind: 'daily', times: ['12:00'] }, { id: 'off', enabled: false })
    const weekly = task({ kind: 'weekly', times: ['11:00'], weekdays: [2] }, { id: 'w' })
    const view = todayView([t, off, weekly], { t1: ['2024-01-03#11:00'] }, new Date(2024, 0, 3)) // 周三
    expect(view.rows).toHaveLength(0)
    expect(view.done.map(d => d.task.id)).toEqual(['t1'])
  })
})
