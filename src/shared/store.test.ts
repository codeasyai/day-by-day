import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from './store'
import type { DayAndDayData } from './types'

// 模拟 chrome.storage.local + onChanged，验证"写盘 → onChanged 回灌镜像"闭环
let storageData: Record<string, unknown> = {}
const listeners = new Set<(changes: Record<string, unknown>, area: string) => void>()

function fireChanged(key: string, newValue: unknown): void {
  const changes = { [key]: { newValue } }
  for (const l of listeners) l(changes, 'local')
}

vi.stubGlobal('chrome', {
  storage: {
    local: {
      get: async (keys: string | string[]) =>
        typeof keys === 'string'
          ? { [keys]: storageData[keys] }
          : Object.fromEntries(keys.map(key => [key, storageData[key]])),
      remove: async (key: string | string[]) => {
        for (const item of typeof key === 'string' ? [key] : key) delete storageData[item]
      },
      set: async (obj: Record<string, unknown>) => {
        storageData = { ...storageData, ...obj }
        for (const [key, newValue] of Object.entries(obj)) fireChanged(key, newValue)
      },
    },
    onChanged: {
      addListener: (l: (changes: Record<string, unknown>, area: string) => void) => {
        listeners.add(l)
      },
      removeListener: (l: (changes: Record<string, unknown>, area: string) => void) => {
        listeners.delete(l)
      },
    },
  },
})

const KEY = 'day-by-day'
const data = (): DayAndDayData => storageData[KEY] as DayAndDayData

beforeEach(async () => {
  storageData = {}
  listeners.clear()
  useStore.setState({ tasks: [], completions: {}, sites: [], commands: [], loaded: false })
})

describe('store', () => {
  it('init 加载数据并置 loaded', async () => {
    const s = useStore.getState()
    await s.init()
    expect(useStore.getState().loaded).toBe(true)
  })

  it('addTask 写进 storage，镜像经 onChanged 回灌（含 notes）', async () => {
    const s = useStore.getState()
    await s.init()
    await s.addTask({
      name: '检查团队日清',
      rule: { kind: 'daily', times: ['11:00', '16:00'] },
      urls: ['https://board.example.com'],
      notes: '## 要点\n- 各组日清',
      enabled: true,
    })
    const stored = data()
    expect(stored.tasks).toHaveLength(1)
    expect(stored.tasks[0]!.rule.times).toEqual(['11:00', '16:00'])
    expect(stored.tasks[0]!.notes).toBe('## 要点\n- 各组日清')
    expect(useStore.getState().tasks).toHaveLength(1)
  })

  it('toggleCompletion 按时间点勾上再取消', async () => {
    const s = useStore.getState()
    await s.init()
    await s.addTask({
      name: 'x',
      rule: { kind: 'daily', times: ['11:00', '16:00'] },
      urls: [],
      enabled: true,
    })
    const id = useStore.getState().tasks[0]!.id

    await s.toggleCompletion(id, '11:00', '2024-01-02')
    await s.toggleCompletion(id, '16:00', '2024-01-02')
    expect(data().completions[id]).toEqual(['2024-01-02#11:00', '2024-01-02#16:00'])

    await s.toggleCompletion(id, '11:00', '2024-01-02')
    expect(data().completions[id]).toEqual(['2024-01-02#16:00'])
  })

  it('removeTask 连带清理完成记录', async () => {
    const s = useStore.getState()
    await s.init()
    await s.addTask({
      name: 'x',
      rule: { kind: 'daily', times: ['11:00'] },
      urls: [],
      enabled: true,
    })
    const id = useStore.getState().tasks[0]!.id
    await s.toggleCompletion(id, '11:00', '2024-01-02')

    await s.removeTask(id)
    expect(data().tasks).toHaveLength(0)
    expect(data().completions[id]).toBeUndefined()
  })

  it('外部（另一个 UI 面）改数据，本面镜像同步', async () => {
    const s = useStore.getState()
    await s.init()

    // 模拟 options 面直接写 storage
    await (globalThis as { chrome: typeof chrome }).chrome.storage.local.set({
      [KEY]: {
        tasks: [
          {
            id: 'ext',
            name: '外部写入',
            rule: { kind: 'daily', times: ['09:00'] },
            urls: [],
            enabled: true,
            createdAt: 1,
          },
        ],
        completions: {},
      },
    })
    expect(useStore.getState().tasks.map(t => t.id)).toEqual(['ext'])
  })

  it('SW 状态不丢：任务/打卡写入后 reminders、lastBatchIds、panelWindowId、sites 原样保留', async () => {
    // 预置一段含 SW 状态的数据（旧实现的写入口会把这些抹掉）
    storageData[KEY] = {
      tasks: [
        {
          id: 't1',
          name: '已有任务',
          rule: { kind: 'daily', times: ['11:00'] },
          urls: [],
          enabled: true,
          createdAt: 1,
        },
      ],
      completions: {},
      reminders: { t1: ['2024-01-02#11:00'] },
      lastBatchIds: ['t1'],
      panelWindowId: 7,
      sites: [{ id: 's1', name: '后台', url: 'https://a.com', tags: ['工作'] }],
    }
    const s = useStore.getState()
    await s.init()

    await s.addTask({ name: '新任务', rule: { kind: 'daily', times: ['09:00'] }, urls: [], enabled: true })
    await s.toggleCompletion('t1', '11:00', '2024-01-02')

    const stored = data()
    expect(stored.reminders).toEqual({ t1: ['2024-01-02#11:00'] })
    expect(stored.lastBatchIds).toEqual(['t1'])
    expect(stored.panelWindowId).toBe(7)
    // normalize 恒输出 incognito 布尔：旧形态站点写回后带 incognito: false
    expect(stored.sites).toEqual([
      { id: 's1', name: '后台', url: 'https://a.com', tags: ['工作'], incognito: false },
    ])
  })

  it('addSite/updateSite/removeSite/moveSite 写盘并回灌镜像', async () => {
    const s = useStore.getState()
    await s.init()

    await s.addSite({ name: '运营后台', url: 'https://admin.example.com', tags: ['工作', '数据'] })
    await s.addSite({ name: '周报文档', url: 'https://docs.example.com', tags: ['文档'] })
    expect(data().sites.map(x => x.name)).toEqual(['运营后台', '周报文档'])
    expect(useStore.getState().sites).toHaveLength(2)

    const first = useStore.getState().sites[0]!
    await s.updateSite(first.id, { tags: ['工作'] })
    expect(data().sites[0]!.tags).toEqual(['工作'])

    await s.moveSite(first.id, 1)
    expect(data().sites.map(x => x.name)).toEqual(['周报文档', '运营后台'])

    await s.removeSite(first.id)
    expect(data().sites.map(x => x.name)).toEqual(['周报文档'])
  })

  it('addCommand/updateCommand/touchCommand/removeCommand/moveCommand 写盘并回灌镜像', async () => {
    const s = useStore.getState()
    await s.init()

    await s.addCommand({ name: '监控规则', cmd: "watch DefaultRuleExecutor exec '{params}'", tags: ['arthas'] })
    await s.addCommand({ name: '统计行数', cmd: 'find . | wc -l', tags: [] })
    expect(data().commands.map(c => c.name)).toEqual(['监控规则', '统计行数'])
    expect(data().commands[0]!.lastUsedAt).toBeUndefined()

    const first = useStore.getState().commands[0]!
    await s.touchCommand(first.id)
    expect(data().commands[0]!.lastUsedAt).toBeTypeOf('number')

    await s.updateCommand(first.id, { tags: ['arthas', 'java'] })
    expect(data().commands[0]!.tags).toEqual(['arthas', 'java'])

    await s.moveCommand(first.id, 1)
    expect(data().commands.map(c => c.name)).toEqual(['统计行数', '监控规则'])

    await s.removeCommand(first.id)
    expect(data().commands.map(c => c.name)).toEqual(['统计行数'])
  })

  it('命令写入不动 SW 状态与 sites：dataOf 全量写盘', async () => {
    storageData[KEY] = {
      tasks: [],
      completions: {},
      reminders: { t1: ['2024-01-02#11:00'] },
      lastBatchIds: ['t1'],
      panelWindowId: 7,
      sites: [{ id: 's1', name: '后台', url: 'https://a.com', tags: [] }],
    }
    const s = useStore.getState()
    await s.init()

    await s.addCommand({ name: 'x', cmd: 'ls', tags: [] })
    const stored = data()
    expect(stored.reminders).toEqual({ t1: ['2024-01-02#11:00'] })
    expect(stored.lastBatchIds).toEqual(['t1'])
    expect(stored.panelWindowId).toBe(7)
    expect(stored.sites).toEqual([
      { id: 's1', name: '后台', url: 'https://a.com', tags: [], incognito: false },
    ])
    expect(stored.commands).toHaveLength(1)
  })

  it('applyImported replace：文件为准（只含配置），打卡保留仍存在任务的，SW 状态原样保留', async () => {
    // 预置现有数据 + SW 状态 + 两个任务的打卡
    storageData[KEY] = {
      tasks: [
        {
          id: 't1',
          name: '现有任务',
          rule: { kind: 'daily', times: ['11:00'] },
          urls: [],
          enabled: true,
          createdAt: 1,
        },
      ],
      completions: { t1: ['2025-12-10#11:00'], tA: ['2025-12-10#09:00'] },
      reminders: { t1: ['2025-12-10#11:00'] },
      lastBatchIds: ['t1'],
      panelWindowId: 7,
      sites: [{ id: 's1', name: '后台', url: 'https://a.com', tags: [] }],
    }
    const s = useStore.getState()
    await s.init()

    await s.applyImported(
      {
        tasks: [
          {
            id: 't1',
            name: '文件里的 t1',
            rule: { kind: 'daily', times: ['10:00'] },
            urls: [],
            enabled: true,
            createdAt: 2,
          },
          {
            id: 't9',
            name: '文件新任务',
            rule: { kind: 'daily', times: ['09:00'] },
            urls: [],
            enabled: true,
            createdAt: 2,
          },
        ],
        sites: [{ id: 's9', name: '文档', url: 'https://b.com', tags: [] }],
        commands: [{ id: 'c9', name: '文件命令', cmd: 'echo c9', tags: [] }],
        notes: [{ id: 'n9', name: '文件便签', content: 'n9 内容', tags: [] }],
      },
      'replace',
    )

    const stored = data()
    expect(stored.tasks.map(t => t.id)).toEqual(['t1', 't9'])
    expect(stored.sites.map(x => x.id)).toEqual(['s9'])
    expect(stored.commands.map(c => c.id)).toEqual(['c9'])
    expect(stored.notes.map(n => n.id)).toEqual(['n9'])
    // 打卡：仍存在任务的保留（t1），被换掉任务的清掉（tA）
    expect(stored.completions).toEqual({ t1: ['2025-12-10#11:00'] })
    // 关键：清空 reminders 会让今天已过点未提醒的时间点在下个 tick 补弹轰炸
    expect(stored.reminders).toEqual({ t1: ['2025-12-10#11:00'] })
    expect(stored.lastBatchIds).toEqual(['t1'])
    expect(stored.panelWindowId).toBe(7)
  })

  it('applyImported merge：追加不重复条目、打卡并集、SW 状态不动', async () => {
    storageData[KEY] = {
      tasks: [
        {
          id: 't1',
          name: '现有任务',
          rule: { kind: 'daily', times: ['11:00'] },
          urls: [],
          enabled: true,
          createdAt: 1,
        },
      ],
      completions: { t1: ['2025-12-10#16:00'] },
      reminders: {},
      lastBatchIds: [],
      sites: [{ id: 's1', name: '后台', url: 'https://a.com', tags: [] }],
      commands: [{ id: 'c1', name: '现有命令', cmd: 'ls', tags: [] }],
      notes: [{ id: 'n1', name: '现有便签', content: 'n1 内容', tags: [] }],
    }
    const s = useStore.getState()
    await s.init()

    await s.applyImported(
      {
        tasks: [
          {
            id: 't1',
            name: '同名任务（别处的修改）',
            rule: { kind: 'daily', times: ['23:00'] },
            urls: [],
            enabled: true,
            createdAt: 9,
          },
          {
            id: 't2',
            name: '新任务',
            rule: { kind: 'daily', times: ['09:00'] },
            urls: [],
            enabled: true,
            createdAt: 2,
          },
        ],
        sites: [{ id: 's2', name: '文档', url: 'https://b.com', tags: [] }],
        commands: [
          { id: 'c1', name: '同 id 命令（别处的修改）', cmd: 'echo override', tags: [] },
          { id: 'c2', name: '新命令', cmd: 'echo c2', tags: [] },
        ],
        notes: [
          { id: 'n1', name: '同 id 便签（别处的修改）', content: 'override', tags: [] },
          { id: 'n2', name: '新便签', content: 'n2 内容', tags: [] },
        ],
      },
      'merge',
    )

    const stored = data()
    expect(stored.tasks.map(t => t.id)).toEqual(['t1', 't2'])
    expect(stored.tasks[0]!.rule.times).toEqual(['11:00']) // 同 id 不覆盖现有修改
    expect(stored.sites.map(x => x.id)).toEqual(['s1', 's2'])
    expect(stored.commands.map(c => c.id)).toEqual(['c1', 'c2'])
    expect(stored.commands[0]!.cmd).toBe('ls') // 同 id 不覆盖现有修改
    expect(stored.notes.map(n => n.id)).toEqual(['n1', 'n2'])
    expect(stored.notes[0]!.content).toBe('n1 内容') // 同 id 不覆盖现有修改
    expect(stored.completions).toEqual({ t1: ['2025-12-10#16:00'] }) // merge 完全不动打卡
    expect(stored.lastBatchIds).toEqual([])
  })
})
