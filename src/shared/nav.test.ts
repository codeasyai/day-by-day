import { describe, expect, it } from 'vitest'
import { collectTags, filterSites, letterColor, moveSite, parseTags, tagColor } from './nav'
import { normalizeUrl } from './tabs'
import type { Site } from './types'

const site = (id: string, name: string, url: string, tags: string[]): Site => ({ id, name, url, tags })

const sites: Site[] = [
  site('a', '运营后台', 'https://admin.example.com', ['工作', '数据']),
  site('b', '周报文档', 'https://docs.example.com/weekly', ['文档']),
  site('c', '数据看板', 'https://bi.example.com', ['数据']),
  site('d', '日清表格', 'https://sheet.example.com', ['工作', '文档']),
]

describe('filterSites', () => {
  it('query 与 tag 都为空时返回全量', () => {
    expect(filterSites(sites, '', '')).toHaveLength(4)
    expect(filterSites(sites, '   ', '')).toHaveLength(4)
  })

  it('query 匹配名称/网址/标签，大小写不敏感', () => {
    expect(filterSites(sites, '后台', '').map(s => s.id)).toEqual(['a'])
    expect(filterSites(sites, 'docs.example', '').map(s => s.id)).toEqual(['b'])
    expect(filterSites(sites, '文档', '').map(s => s.id)).toEqual(['b', 'd']) // 名称 + 标签都命中
    expect(filterSites(sites, 'DOCS', '').map(s => s.id)).toEqual(['b'])
  })

  it('tag 精确过滤，与 query 叠加', () => {
    expect(filterSites(sites, '', '数据').map(s => s.id)).toEqual(['a', 'c'])
    expect(filterSites(sites, '周报', '文档').map(s => s.id)).toEqual(['b'])
    expect(filterSites(sites, '后台', '文档')).toEqual([])
  })
})

describe('collectTags', () => {
  it('去重并保留首次出现顺序', () => {
    expect(collectTags(sites)).toEqual(['工作', '数据', '文档'])
  })
  it('无标签时为空', () => {
    expect(collectTags([site('x', 'X', 'https://x.com', [])])).toEqual([])
  })
})

describe('moveSite', () => {
  it('上移交换相邻两项', () => {
    expect(moveSite(sites, 'b', -1).map(s => s.id)).toEqual(['b', 'a', 'c', 'd'])
  })
  it('下移交换相邻两项', () => {
    expect(moveSite(sites, 'b', 1).map(s => s.id)).toEqual(['a', 'c', 'b', 'd'])
  })
  it('首位上移、末位下移越界原样返回', () => {
    expect(moveSite(sites, 'a', -1)).toEqual(sites)
    expect(moveSite(sites, 'd', 1)).toEqual(sites)
  })
  it('找不到 id 原样返回', () => {
    expect(moveSite(sites, 'ghost', 1)).toEqual(sites)
  })
})

describe('parseTags', () => {
  it('中英文逗号、顿号、空白都作分隔，去空去重', () => {
    expect(parseTags('工作，数据、文档 数据')).toEqual(['工作', '数据', '文档'])
  })
  it('全空白给空数组', () => {
    expect(parseTags('  ，、 ')).toEqual([])
  })
})

describe('letterColor', () => {
  it('同名同色、不同名可不同色', () => {
    expect(letterColor('运营后台')).toBe(letterColor(' 运营后台 '))
    expect(letterColor('运营后台')).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('tagColor', () => {
  it('同一标签永远同色，结果落在调色板内', () => {
    expect(tagColor('部署')).toBe(tagColor('部署'))
    expect(tagColor('部署')).toMatchObject({ bg: /^#[0-9a-f]{6}$/, fg: /^#[0-9a-f]{6}$/ })
  })

  it('同首字不同串的标签可不同色（整串哈希而非首字）', () => {
    const seen = new Set(['部署', '部落'].map(t => tagColor(t).bg))
    expect(seen.size).toBeGreaterThan(1)
  })

  it('多组标签取色覆盖多种颜色（哈希分布，不都挤在一个色上）', () => {
    const bgs = new Set(['部署', '运维', '数据库', '排障', '网络', 'git'].map(t => tagColor(t).bg))
    expect(bgs.size).toBeGreaterThan(2)
  })
})

describe('normalizeUrl', () => {
  it('没写协议头补 https://，已有 http(s) 不动，空白给空串', () => {
    expect(normalizeUrl('admin.example.com')).toBe('https://admin.example.com')
    expect(normalizeUrl('http://a.com')).toBe('http://a.com')
    expect(normalizeUrl('HTTPS://A.com')).toBe('HTTPS://A.com')
    expect(normalizeUrl('  ')).toBe('')
  })
})
