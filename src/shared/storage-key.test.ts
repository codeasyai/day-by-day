import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadData } from './storage'

const KEY = 'day-by-day'
const LEGACY_KEY = 'day-and-day'

function mockStorage(initial: Record<string, unknown>) {
  const data = { ...initial }
  const operations: string[] = []
  const get = vi.fn(async (keys: string | string[]) => {
    const requested = typeof keys === 'string' ? [keys] : keys
    return Object.fromEntries(requested.map(key => [key, data[key]]))
  })
  const set = vi.fn(async (values: Record<string, unknown>) => {
    operations.push('set')
    Object.assign(data, values)
  })
  const remove = vi.fn(async (keys: string | string[]) => {
    operations.push('remove')
    for (const key of typeof keys === 'string' ? [keys] : keys) delete data[key]
  })
  vi.stubGlobal('chrome', { storage: { local: { get, set, remove } } })
  return { data, get, set, remove, operations }
}

afterEach(() => vi.unstubAllGlobals())

describe('local storage key migration', () => {
  it('moves existing user data to day-by-day before deleting the old key', async () => {
    const legacy = {
      tasks: [],
      sites: [{ id: 'site-1', name: 'Example', url: 'https://example.com', tags: [] }],
      commands: [],
      notes: [],
      completions: {},
    }
    const storage = mockStorage({ [LEGACY_KEY]: legacy })

    const data = await loadData()

    expect(data.sites).toEqual([
      { id: 'site-1', name: 'Example', url: 'https://example.com', tags: [], incognito: false },
    ])
    expect(storage.data[KEY]).toEqual(legacy)
    expect(storage.data).not.toHaveProperty(LEGACY_KEY)
    expect(storage.operations).toEqual(['set', 'remove'])
  })

  it('keeps the canonical key when both keys exist and removes the stale key', async () => {
    const canonical = { tasks: [], sites: [], commands: [], notes: [], completions: {} }
    const stale = { tasks: [{ invalid: true }] }
    const storage = mockStorage({ [KEY]: canonical, [LEGACY_KEY]: stale })

    await loadData()

    expect(storage.data[KEY]).toEqual(canonical)
    expect(storage.data).not.toHaveProperty(LEGACY_KEY)
    expect(storage.set).not.toHaveBeenCalled()
  })

  it('returns an empty normalized store when neither key exists', async () => {
    const storage = mockStorage({})

    const data = await loadData()

    expect(data).toEqual({
      tasks: [],
      completions: {},
      reminders: {},
      lastBatchIds: [],
      sites: [],
      commands: [],
      notes: [],
    })
    expect(storage.set).not.toHaveBeenCalled()
    expect(storage.remove).not.toHaveBeenCalled()
  })
})
