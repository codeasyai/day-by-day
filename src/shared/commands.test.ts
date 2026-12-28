import { describe, expect, it } from 'vitest'
import { defaultCommands, filterCommands, moveCommand, touchCommand } from './commands'
import type { Command } from './types'

const cmd = (id: string, name: string, cmdText: string, tags: string[], lastUsedAt?: number): Command => ({
  id,
  name,
  cmd: cmdText,
  tags,
  ...(lastUsedAt === undefined ? {} : { lastUsedAt }),
})

const commands: Command[] = [
  cmd('a', '监控规则执行', "watch DefaultRuleExecutor exec '{params}' -n 5", ['arthas', 'java']),
  cmd('b', '统计Java行数', 'find . -name "*.java" -exec wc -l {} \\;', ['shell'], 200),
  cmd('c', 'arthas trace', 'trace com.demo.Service doQuery', ['arthas'], 300),
  cmd('d', 'git 清理分支', 'git branch --merged | xargs git branch -d', ['git']),
]

describe('filterCommands', () => {
  it('query 与 tag 都为空时返回全量', () => {
    expect(filterCommands(commands, '', '')).toHaveLength(4)
    expect(filterCommands(commands, '   ', '')).toHaveLength(4)
  })

  it('query 匹配名称/命令文本/标签，大小写不敏感', () => {
    expect(filterCommands(commands, '规则', '').map(c => c.id)).toEqual(['a'])
    expect(filterCommands(commands, 'wc -l', '').map(c => c.id)).toEqual(['b'])
    expect(filterCommands(commands, 'ARTHAS', '').map(c => c.id)).toEqual(['a', 'c'])
    expect(filterCommands(commands, 'GIT', '')).toHaveLength(1) // 标签 git + 名称 git 清理分支都命中 d
  })

  it('tag 精确过滤，与 query 叠加', () => {
    expect(filterCommands(commands, '', 'arthas').map(c => c.id)).toEqual(['a', 'c'])
    expect(filterCommands(commands, 'trace', 'arthas').map(c => c.id)).toEqual(['c'])
    expect(filterCommands(commands, 'wc -l', 'arthas')).toEqual([])
  })
})

describe('defaultCommands', () => {
  it('空集合给空', () => {
    expect(defaultCommands([])).toEqual([])
  })

  it('都不足 n 个时全量返回', () => {
    expect(defaultCommands(commands.slice(0, 2))).toHaveLength(2)
  })

  it('从未使用的按收藏顺序补满空位，新收藏的命令能被看见', () => {
    expect(defaultCommands(commands, 3).map(c => c.id)).toEqual(['c', 'b', 'a'])
  })

  it('默认取最近 5 个，超过 5 条用时截断', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => cmd(id, id, id, [], 100 + id.charCodeAt(0)))
    expect(defaultCommands(six).map(c => c.id)).toEqual(['f', 'e', 'd', 'c', 'b'])
  })

  it('使用过的超过 n 个时取最近 n 个，lastUsedAt 同刻按收藏顺序', () => {
    const tied = [
      cmd('a', 'A', 'a', [], 500),
      cmd('b', 'B', 'b', [], 500),
      cmd('c', 'C', 'c', [], 500),
      cmd('d', 'D', 'd', [], 400),
    ]
    expect(defaultCommands(tied, 3).map(c => c.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('touchCommand', () => {
  it('只更新目标条目的 lastUsedAt，不动数组顺序', () => {
    const next = touchCommand(commands, 'a', 999)
    expect(next.map(c => c.lastUsedAt)).toEqual([999, 200, 300, undefined])
    expect(next.map(c => c.id)).toEqual(['a', 'b', 'c', 'd'])
    // 原数组不被修改
    expect(commands[0]!.lastUsedAt).toBeUndefined()
  })
})

describe('moveCommand', () => {
  it('上移/下移交换相邻两项，越界原样返回', () => {
    expect(moveCommand(commands, 'b', -1).map(c => c.id)).toEqual(['b', 'a', 'c', 'd'])
    expect(moveCommand(commands, 'a', -1).map(c => c.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(moveCommand(commands, 'd', 1).map(c => c.id)).toEqual(['a', 'b', 'c', 'd'])
  })
})
