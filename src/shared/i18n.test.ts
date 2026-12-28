import { describe, expect, it } from 'vitest'
import { translateText } from './i18n'

describe('translateText', () => {
  it('translates known Chinese UI strings to English', () => {
    expect(translateText('今天', 'en')).toBe('Today')
    expect(translateText('保存', 'en')).toBe('Save')
  })

  it('preserves leading and trailing whitespace', () => {
    expect(translateText('  保存  ', 'en')).toBe('  Save  ')
  })

  it('translates dynamic task counts', () => {
    expect(translateText('3 项待办', 'en')).toBe('3 tasks left')
    expect(translateText('2 项待处理', 'en')).toBe('2 items need attention')
    expect(translateText('已完成 5', 'en')).toBe('5 completed')
    expect(translateText('打开 4 个关联网页', 'en')).toBe('Open 4 linked websites')
  })

  it('leaves unknown strings unchanged', () => {
    expect(translateText('尚未收录的新提示', 'en')).toBe('尚未收录的新提示')
  })

  it('keeps Chinese strings unchanged for Chinese UI', () => {
    expect(translateText('保存', 'zh-CN')).toBe('保存')
  })
})
