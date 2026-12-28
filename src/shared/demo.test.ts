import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDemoData } from './demo'
import { initializeDemoDataIfEmpty } from './storage'

const KEY = 'day-by-day'
const LEGACY_KEY = 'day-and-day'
const fixedDate = new Date('2026-12-28T08:15:00.000Z')

describe('createDemoData', () => {
  it('creates useful, clearly marked English examples', () => {
    const data = createDemoData('en-US', fixedDate)
    expect(data.tasks).toHaveLength(2)
    expect(data.tasks[0]!.name).toContain('[Demo]')
    expect(data.sites).toHaveLength(2)
    expect(data.commands[0]!.cmd).toBe('git status --short')
    expect(data.notes[0]!.name).toContain('[Demo]')
    expect(data.completions).toEqual({})
    expect(data.reminders).toEqual({})
  })

  it('creates localized Chinese examples for Chinese browser languages', () => {
    const data = createDemoData('zh-CN', fixedDate)
    expect(data.tasks[0]!.name).toContain('【示例】')
    expect(data.sites[0]!.name).toContain('【示例】')
    expect(data.notes[0]!.content).toContain('这是示例便签')
  })

  it('schedules the sample tasks in the future relative to installation time', () => {
    const data = createDemoData('en', new Date(2026, 11, 28, 22, 30))
    expect(data.tasks[0]!.rule.times).toEqual(['23:00'])
    expect(data.tasks[1]!.rule.times).toEqual(['01:00'])
  })
})

describe('initializeDemoDataIfEmpty', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('seeds demo content only when the storage key does not exist', async () => {
    let stored: unknown = undefined
    const set = vi.fn(async (value: Record<string, unknown>) => {
      stored = value[KEY]
    })
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn(async (keys: string | string[]) =>
            typeof keys === 'string'
              ? { [keys]: stored }
              : Object.fromEntries(keys.map(key => [key, key === KEY ? stored : undefined])),
          ),
          set,
          remove: vi.fn(async () => undefined),
        },
      },
    })

    const initialized = await initializeDemoDataIfEmpty('en-US', fixedDate)
    expect(initialized).toBe(true)
    expect(set).toHaveBeenCalledOnce()
    expect((stored as ReturnType<typeof createDemoData>).tasks).toHaveLength(2)
  })

  it('never overwrites an existing user store, even if its arrays are empty', async () => {
    const existing = { tasks: [], sites: [], commands: [], notes: [], completions: {} }
    const set = vi.fn()
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn(async (keys: string | string[]) =>
            typeof keys === 'string'
              ? { [keys]: existing }
              : Object.fromEntries(keys.map(key => [key, key === KEY ? existing : undefined])),
          ),
          set,
          remove: vi.fn(async () => undefined),
        },
      },
    })

    const initialized = await initializeDemoDataIfEmpty('zh-CN', fixedDate)
    expect(initialized).toBe(false)
    expect(set).not.toHaveBeenCalled()
  })
})
