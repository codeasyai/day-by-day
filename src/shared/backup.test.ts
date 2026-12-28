import { describe, expect, it } from 'vitest'
import {
  backupFileName,
  exportPayload,
  formatExportedAt,
  mergeData,
  parseBackupFile,
  pruneCompletions,
} from './backup'
import type { Command, DayAndDayData, Note, Site, Task } from './types'

const task = (id: string, times: string[] = ['11:00']): Task => ({
  id,
  name: `任务${id}`,
  rule: { kind: 'daily', times },
  urls: [],
  enabled: true,
  createdAt: 1,
})

const site = (id: string): Site => ({ id, name: `站${id}`, url: 'https://a.com', tags: [] })

const command = (id: string): Command => ({ id, name: `命令${id}`, cmd: `echo ${id}`, tags: [] })

const note = (id: string): Note => ({ id, name: `便签${id}`, content: `内容 ${id}`, tags: [] })

const fullData = (): DayAndDayData => ({
  tasks: [task('t1'), task('t2', ['09:00'])],
  completions: { t1: ['2025-12-10#11:00'] },
  reminders: { t1: ['2025-12-10#11:00'] },
  lastBatchIds: ['t1'],
  panelWindowId: 7,
  sites: [site('s1')],
  commands: [command('c1')],
  notes: [note('n1')],
})

describe('exportPayload', () => {
  it('只含 tasks/sites/commands，打卡与 SW 运行时状态不进文件', () => {
    const file = exportPayload(fullData())
    expect(file.app).toBe('day-by-day')
    expect(file.version).toBe(1)
    expect(file.data.tasks).toHaveLength(2)
    expect(file.data.sites).toHaveLength(1)
    expect(file.data.commands).toHaveLength(1)
    const text = JSON.stringify(file)
    expect(text).not.toContain('completions')
    expect(text).not.toContain('reminders')
    expect(text).not.toContain('lastBatchIds')
    expect(text).not.toContain('panelWindowId')
  })

  it('exportedAt 是 ISO 时间', () => {
    const file = exportPayload(fullData(), new Date('2025-12-10T07:30:00Z'))
    expect(file.exportedAt).toBe('2025-12-10T07:30:00.000Z')
  })
})

describe('parseBackupFile', () => {
  it('导出 → 导入往返内容一致（不含打卡）', () => {
    const file = exportPayload(fullData())
    const result = parseBackupFile(JSON.stringify(file))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.backup.tasks).toEqual(fullData().tasks)
    // normalize 恒输出 incognito 布尔：原文件无字段也补 false
    expect(result.backup.sites).toEqual([{ ...site('s1'), incognito: false }])
    expect(result.backup.commands).toEqual(fullData().commands)
    expect(result.backup.notes).toEqual(fullData().notes)
    expect('completions' in result.backup).toBe(false)
    expect(result.backup.exportedAt).toBe(file.exportedAt)
  })

  it('早期全量格式的文件也能读：配置照常导入，completions 忽略', () => {
    const result = parseBackupFile(
      JSON.stringify({
        app: 'day-by-day',
        version: 1,
        exportedAt: '2025-12-01T00:00:00.000Z',
        data: {
          tasks: [
            { id: 't1', name: '任务t1', rule: { kind: 'daily', times: ['11:00'] }, urls: [], enabled: true, createdAt: 1 },
          ],
          sites: [site('s1')],
          completions: { t1: ['2025-12-10#11:00'] },
        },
      }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.backup.tasks).toHaveLength(1)
    expect(result.backup.sites).toHaveLength(1)
    expect('completions' in result.backup).toBe(false)
  })

  it('incognito 字段：导出文件原样携带；旧备份无字段导入补 false；作废的 incognitoMode 读时忽略', () => {
    const data = fullData()
    data.sites = [{ ...site('s1'), incognito: true }]
    const file = JSON.parse(JSON.stringify(exportPayload(data)))
    expect(file.data.sites[0].incognito).toBe(true)
    const result = parseBackupFile(JSON.stringify(file))
    if (!result.ok) return expect.unreachable()
    expect(result.backup.sites).toEqual([{ ...site('s1'), incognito: true }])

    // 作废方案（每条目 incognitoMode）遗留的备份文件：字段读时忽略，不报错
    file.data.sites[0].incognitoMode = 'reuse'
    const stale = parseBackupFile(JSON.stringify(file))
    if (!stale.ok) return expect.unreachable()
    expect(stale.backup.sites).toEqual([{ ...site('s1'), incognito: true }])

    const legacy = JSON.parse(JSON.stringify(exportPayload(fullData())))
    delete legacy.data.sites[0].incognito
    const legacyResult = parseBackupFile(JSON.stringify(legacy))
    if (!legacyResult.ok) return expect.unreachable()
    expect(legacyResult.backup.sites).toEqual([{ ...site('s1'), incognito: false }])
  })

  it('坏 JSON / 非对象 / 缺 app 标记都报错', () => {
    expect(parseBackupFile('not json')).toMatchObject({ ok: false })
    expect(parseBackupFile('"字符串"')).toMatchObject({ ok: false })
    expect(parseBackupFile('{"tasks":[]}')).toMatchObject({
      ok: false,
      error: expect.stringContaining('格式标记'),
    })
    expect(parseBackupFile(JSON.stringify({ app: 'other-app', data: {} }))).toMatchObject({
      ok: false,
    })
    // The renamed product format intentionally does not accept the old export marker.
    expect(parseBackupFile(JSON.stringify({ app: 'day-and-day', data: {} }))).toMatchObject({
      ok: false,
      error: expect.stringContaining('day-by-day'),
    })
  })

  it('旧格式数据经 normalize 迁移：旧单 time', () => {
    const result = parseBackupFile(
      JSON.stringify({
        app: 'day-by-day',
        version: 1,
        exportedAt: '2025-01-01T00:00:00.000Z',
        data: {
          tasks: [
            {
              id: 'old',
              name: '旧任务',
              rule: { kind: 'daily', time: '08:00' },
              urls: [],
              enabled: true,
              createdAt: 1,
            },
          ],
        },
      }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.backup.tasks[0]!.rule).toEqual({ kind: 'daily', times: ['08:00'] })
  })

  it('lastUsedAt 随命令/便签往返保留；旧备份无 commands/notes 字段读作空数组', () => {
    const data = fullData()
    data.commands = [{ ...command('c1'), lastUsedAt: 1700000000000 }]
    data.notes = [{ ...note('n1'), lastUsedAt: 1700000000001 }]
    const result = parseBackupFile(JSON.stringify(exportPayload(data)))
    if (!result.ok) return expect.unreachable()
    expect(result.backup.commands).toEqual([{ ...command('c1'), lastUsedAt: 1700000000000 }])
    expect(result.backup.notes).toEqual([{ ...note('n1'), lastUsedAt: 1700000000001 }])

    const legacy = parseBackupFile(
      JSON.stringify({ app: 'day-by-day', version: 1, data: { tasks: [], sites: [] } }),
    )
    if (!legacy.ok) return expect.unreachable()
    expect(legacy.backup.commands).toEqual([])
    expect(legacy.backup.notes).toEqual([])
  })

  it('坏条目丢弃不报错；空内容通过（摘要显示 0）', () => {
    const result = parseBackupFile(
      JSON.stringify({
        app: 'day-by-day',
        data: { tasks: [{ id: 'x' }], sites: [{ id: 'y' }] },
      }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.backup.tasks).toHaveLength(0)
    expect(result.backup.sites).toHaveLength(0)
  })
})

describe('mergeData', () => {
  it('现有顺序不动，文件新条目按序补尾，同 id 跳过不覆盖', () => {
    const current = {
      tasks: [task('a'), task('b')],
      sites: [site('s1')],
      commands: [command('c1')],
      notes: [note('n1')],
    }
    const imported = {
      tasks: [task('b', ['23:00']), task('c')], // b 同 id：跳过，现有 b 不被覆盖
      sites: [site('s0'), site('s1')],
      commands: [command('c1'), command('c2')],
      notes: [note('n1'), note('n2')],
    }
    const merged = mergeData(current, imported)
    expect(merged.tasks.map(t => t.id)).toEqual(['a', 'b', 'c'])
    expect(merged.tasks[1]!.rule.times).toEqual(['11:00']) // 现有 b 保持原样
    expect(merged.sites.map(s => s.id)).toEqual(['s1', 's0'])
    expect(merged.commands.map(c => c.id)).toEqual(['c1', 'c2'])
    expect(merged.notes.map(n => n.id)).toEqual(['n1', 'n2'])
    expect(merged.notes[0]!.content).toBe('内容 n1') // 同 id 不覆盖现有内容
  })
})

describe('pruneCompletions', () => {
  it('保留仍存在任务的打卡，被换掉任务的条目移除', () => {
    const pruned = pruneCompletions(
      { t1: ['2025-12-10#11:00'], tA: ['2025-12-10#09:00'] },
      new Set(['t1', 't9']),
    )
    expect(pruned).toEqual({ t1: ['2025-12-10#11:00'] })
  })

  it('全被换掉时清空；空条目也移除', () => {
    expect(pruneCompletions({ t1: ['x'] }, new Set())).toEqual({})
    expect(pruneCompletions({ t1: [], t2: ['y'] }, new Set(['t1', 't2']))).toEqual({ t2: ['y'] })
  })
})

describe('辅助函数', () => {
  it('backupFileName 带日期与时分', () => {
    expect(backupFileName(new Date(2025, 11, 10, 15, 30))).toBe(
      'day-by-day-backup-2025-12-10-1530.json',
    )
  })

  it('formatExportedAt 本地展示；非法输入给空串', () => {
    expect(formatExportedAt(new Date(2025, 11, 10, 15, 30).toISOString())).toBe('2025-12-10 15:30')
    expect(formatExportedAt('oops')).toBe('')
  })
})
