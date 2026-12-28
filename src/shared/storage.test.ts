import { describe, expect, it } from 'vitest'
import { normalize } from './storage'

/** 旧形态数据（单 time + 按天完成/提醒）的读时迁移 */
const legacyRaw = {
  tasks: [
    {
      id: 'a',
      name: '检查日清',
      rule: { kind: 'daily', time: '11:00' },
      urls: ['https://board.example.com'],
      notes: '## 要点',
      enabled: true,
      createdAt: 1,
    },
    {
      id: 'w',
      name: '周会',
      rule: { kind: 'weekly', time: '14:00', weekdays: [2, 4] },
      urls: [],
      enabled: true,
      createdAt: 2,
    },
  ],
  completions: { a: ['2024-01-01', '2024-01-02'], w: ['2024-01-02'] },
  reminders: { a: '2024-01-02' },
}

describe('normalize 迁移', () => {
  it('旧单 time 规则 → times:[time]，保留其余字段与 notes', () => {
    const d = normalize(legacyRaw)
    expect(d.tasks[0]!.rule.times).toEqual(['11:00'])
    expect(d.tasks[0]!.notes).toBe('## 要点')
    expect(d.tasks[1]!.rule).toEqual({ kind: 'weekly', times: ['14:00'], weekdays: [2, 4] })
  })

  it('旧按天完成条目 → 补上该任务当时的唯一时间点', () => {
    const d = normalize(legacyRaw)
    expect(d.completions.a).toEqual(['2024-01-01#11:00', '2024-01-02#11:00'])
    expect(d.completions.w).toEqual(['2024-01-02#14:00'])
  })

  it('旧按天提醒记录（string）→ 同样迁移为时间点键', () => {
    const d = normalize(legacyRaw)
    expect(d.reminders?.a).toEqual(['2024-01-02#11:00'])
  })

  it('新形态数据原样通过：times 数组、已是 日#时间 的条目', () => {
    const d = normalize({
      tasks: [
        {
          id: 'a',
          name: '检查日清',
          rule: { kind: 'daily', times: ['11:00', '16:00', '19:00'] },
          urls: [],
          enabled: true,
          createdAt: 1,
        },
      ],
      completions: { a: ['2024-01-02#11:00'] },
      reminders: { a: ['2024-01-02#11:00'] },
      lastBatchIds: ['a'],
      panelWindowId: 7,
    })
    expect(d.tasks[0]!.rule.times).toEqual(['11:00', '16:00', '19:00'])
    expect(d.completions.a).toEqual(['2024-01-02#11:00'])
    expect(d.reminders?.a).toEqual(['2024-01-02#11:00'])
    expect(d.panelWindowId).toBe(7)
  })

  it('条目去重排序；坏条目丢弃', () => {
    const d = normalize({
      tasks: [
        {
          id: 'a',
          name: 'x',
          rule: { kind: 'daily', times: ['11:00'] },
          urls: [],
          enabled: true,
          createdAt: 1,
        },
      ],
      completions: { a: ['2024-01-02#11:00', '2024-01-02#11:00', 42, '2024-01-01#11:00'] },
    })
    expect(d.completions.a).toEqual(['2024-01-01#11:00', '2024-01-02#11:00'])
  })

  it('无有效时间的任务整条丢弃；空库返回空数据', () => {
    const d = normalize({
      tasks: [{ id: 'bad', name: 'x', rule: { kind: 'daily' }, urls: [], enabled: true, createdAt: 1 }],
    })
    expect(d.tasks).toHaveLength(0)
    expect(normalize(undefined)).toEqual({
      tasks: [],
      completions: {},
      reminders: {},
      lastBatchIds: [],
      sites: [],
      commands: [],
      notes: [],
    })
  })

  it('sites 校验：坏条目丢弃，tags trim 去空去重；无字段补空数组、incognito 缺省 false', () => {
    const d = normalize({
      sites: [
        { id: 'a', name: '后台', url: 'https://a.com', tags: [' 工作 ', '', 42, '工作'] },
        { id: 'b', name: '网盘', url: 'https://b.com', tags: [], incognito: true },
        { id: 'e', name: '假值', url: 'https://e.com', tags: [], incognito: 'yes' },
        { id: 'f', name: '零值', url: 'https://f.com', tags: [], incognito: 0 },
        { id: '', name: 'x', url: 'https://b.com', tags: [] },
        { id: 'c', name: '', url: 'https://c.com', tags: [] },
        { id: 'd', name: 'ok', url: 'https://d.com', tags: 'not-array' },
        'garbage',
      ],
    })
    expect(d.sites).toEqual([
      { id: 'a', name: '后台', url: 'https://a.com', tags: ['工作'], incognito: false },
      { id: 'b', name: '网盘', url: 'https://b.com', tags: [], incognito: true },
      { id: 'e', name: '假值', url: 'https://e.com', tags: [], incognito: true },
      { id: 'f', name: '零值', url: 'https://f.com', tags: [], incognito: false },
      { id: 'd', name: 'ok', url: 'https://d.com', tags: [], incognito: false },
    ])
    expect(normalize({}).sites).toEqual([])
  })

  it('commands 校验：坏条目丢弃，tags trim 去空去重；lastUsedAt 非有限数字丢弃、无字段缺省；无字段补空数组', () => {
    const d = normalize({
      commands: [
        { id: 'a', name: '监控规则', cmd: "watch DefaultRuleExecutor exec '{params}'", tags: [' arthas ', '', 42, 'arthas'], lastUsedAt: 100 },
        { id: 'b', name: '统计行数', cmd: 'find . | wc -l', tags: 'not-array', lastUsedAt: '300' },
        { id: 'c', name: '无标签', cmd: 'ls -la', lastUsedAt: Number.NaN },
        { id: 'd', name: '负值时间', cmd: 'echo hi', tags: [], lastUsedAt: -1 },
        { id: '', name: 'x', cmd: 'ls' },
        { id: 'e', name: '', cmd: 'ls' },
        { id: 'f', name: 'ok', cmd: '' },
        'garbage',
      ],
    })
    expect(d.commands).toEqual([
      { id: 'a', name: '监控规则', cmd: "watch DefaultRuleExecutor exec '{params}'", tags: ['arthas'], lastUsedAt: 100 },
      { id: 'b', name: '统计行数', cmd: 'find . | wc -l', tags: [] },
      { id: 'c', name: '无标签', cmd: 'ls -la', tags: [] },
      { id: 'd', name: '负值时间', cmd: 'echo hi', tags: [], lastUsedAt: -1 },
    ])
    expect(normalize({}).commands).toEqual([])
  })

  it('notes 校验：坏条目丢弃，tags trim 去空去重；lastUsedAt 非有限数字丢弃、无字段缺省；无字段补空数组', () => {
    const d = normalize({
      notes: [
        { id: 'a', name: '跳板机', content: 'ssh admin@10.2.3.4', tags: [' 测试 ', '', 42, '测试'], lastUsedAt: 100 },
        { id: 'b', name: '门禁', content: '东门 1234#', tags: 'not-array', lastUsedAt: '300' },
        { id: 'c', name: '无标签', content: '内容', lastUsedAt: Number.NaN },
        { id: 'd', name: '负值时间', content: '内容', tags: [], lastUsedAt: -1 },
        { id: '', name: 'x', content: '内容' },
        { id: 'e', name: '', content: '内容' },
        { id: 'f', name: 'ok', content: '' },
        'garbage',
      ],
    })
    expect(d.notes).toEqual([
      { id: 'a', name: '跳板机', content: 'ssh admin@10.2.3.4', tags: ['测试'], lastUsedAt: 100 },
      { id: 'b', name: '门禁', content: '东门 1234#', tags: [] },
      { id: 'c', name: '无标签', content: '内容', tags: [] },
      { id: 'd', name: '负值时间', content: '内容', tags: [], lastUsedAt: -1 },
    ])
    expect(normalize({}).notes).toEqual([])
  })

  it('旧按天条目对应任务已不存在 → 兜底 00:00 保留数据', () => {
    const d = normalize({ completions: { ghost: ['2024-01-02'] } })
    expect(d.completions.ghost).toEqual(['2024-01-02#00:00'])
  })
})
