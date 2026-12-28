import { describe, expect, it } from 'vitest'
import { defaultNotes, filterNotes, moveNote, touchNote } from './notes'
import type { Note } from './types'

const note = (id: string, name: string, content: string, tags: string[], lastUsedAt?: number): Note => ({
  id,
  name,
  content,
  tags,
  ...(lastUsedAt === undefined ? {} : { lastUsedAt }),
})

const notes: Note[] = [
  note('a', '测试跳板机', 'ssh admin@10.2.3.4\n密码见密码库「跳板机」', ['测试', '服务器']),
  note('b', '会议室门禁', '东门 1234#，西门 5678', ['办公'], 200),
  note('c', '发版账号', 'release-bot / token: abcd1234', ['发布'], 300),
  note('d', '周报模板', '本周进展：\n1. ……\n2. ……', []),
]

describe('filterNotes', () => {
  it('query 与 tag 都为空时返回全量', () => {
    expect(filterNotes(notes, '', '')).toHaveLength(4)
    expect(filterNotes(notes, '   ', '')).toHaveLength(4)
  })

  it('query 匹配名称/正文/标签，大小写不敏感', () => {
    expect(filterNotes(notes, '跳板', '').map(n => n.id)).toEqual(['a'])
    expect(filterNotes(notes, 'abcd', '').map(n => n.id)).toEqual(['c'])
    expect(filterNotes(notes, '测试', '')).toHaveLength(1) // 标签 测试 + 名称 测试跳板机 命中同一条 a
    expect(filterNotes(notes, '办公', '')).toHaveLength(1)
  })

  it('tag 精确过滤，与 query 叠加', () => {
    expect(filterNotes(notes, '', '测试').map(n => n.id)).toEqual(['a'])
    expect(filterNotes(notes, 'token', '发布').map(n => n.id)).toEqual(['c'])
    expect(filterNotes(notes, 'ssh', '办公')).toEqual([])
  })
})

describe('defaultNotes', () => {
  it('空集合给空', () => {
    expect(defaultNotes([])).toEqual([])
  })

  it('都不足 n 个时全量返回', () => {
    expect(defaultNotes(notes.slice(0, 2))).toHaveLength(2)
  })

  it('从未使用的按收藏顺序补满空位，新收藏的便签能被看见', () => {
    expect(defaultNotes(notes, 3).map(n => n.id)).toEqual(['c', 'b', 'a'])
  })

  it('默认取最近 5 个，超过 5 条用时截断', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => note(id, id, id, [], 100 + id.charCodeAt(0)))
    expect(defaultNotes(six).map(n => n.id)).toEqual(['f', 'e', 'd', 'c', 'b'])
  })

  it('使用过的超过 n 个时取最近 n 个，lastUsedAt 同刻按收藏顺序', () => {
    const tied = [
      note('a', 'A', 'a', [], 500),
      note('b', 'B', 'b', [], 500),
      note('c', 'C', 'c', [], 500),
      note('d', 'D', 'd', [], 400),
    ]
    expect(defaultNotes(tied, 3).map(n => n.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('touchNote', () => {
  it('只更新目标条目的 lastUsedAt，不动数组顺序', () => {
    const next = touchNote(notes, 'a', 999)
    expect(next.map(n => n.lastUsedAt)).toEqual([999, 200, 300, undefined])
    expect(next.map(n => n.id)).toEqual(['a', 'b', 'c', 'd'])
    // 原数组不被修改
    expect(notes[0]!.lastUsedAt).toBeUndefined()
  })
})

describe('moveNote', () => {
  it('上移/下移交换相邻两项，越界原样返回', () => {
    expect(moveNote(notes, 'b', -1).map(n => n.id)).toEqual(['b', 'a', 'c', 'd'])
    expect(moveNote(notes, 'a', -1).map(n => n.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(moveNote(notes, 'd', 1).map(n => n.id)).toEqual(['a', 'b', 'c', 'd'])
  })
})
