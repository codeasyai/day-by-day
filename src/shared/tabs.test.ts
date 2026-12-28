import { describe, expect, it } from 'vitest'
import { hostOf, pickIncognitoHost, pickIncognitoPage } from './tabs'

describe('hostOf', () => {
  it('取 URL host：含显式端口，默认端口被 URL 规范剥掉；解析不了返回 null', () => {
    expect(hostOf('https://a.example.com/path?q=1')).toBe('a.example.com')
    expect(hostOf('https://localhost:3000/x')).toBe('localhost:3000')
    expect(hostOf('https://a.com:443/')).toBe('a.com')
    expect(hostOf('不是网址')).toBe(null)
  })
})

describe('pickIncognitoPage', () => {
  const t = (id: number, url: string, opts: { active?: boolean; incognito?: boolean } = {}) => ({
    id,
    windowId: 100 + id,
    url,
    active: opts.active ?? false,
    incognito: opts.incognito ?? true,
  })

  it('host+路径+查询全等才算同页（hash 忽略）', () => {
    const cands = [t(1, 'https://a.com/portal/login#top'), t(2, 'https://a.com/portal/login', { active: true })]
    expect(pickIncognitoPage(cands, 'https://a.com/portal/login')).toMatchObject({ id: 2 })
  })

  it('同 host 不同路径 / 不同查询 / 子域都不算同页', () => {
    const cands = [t(1, 'https://a.com/portal/home'), t(2, 'https://a.com/portal/login?x=1'), t(3, 'https://x.a.com/portal/login')]
    expect(pickIncognitoPage(cands, 'https://a.com/portal/login')).toBe(null)
  })

  it('只挑无痕标签：普通窗口里的同页标签不算', () => {
    expect(pickIncognitoPage([t(1, 'https://a.com/portal/login', { incognito: false })], 'https://a.com/portal/login')).toBe(null)
  })

  it('无 url 的候选跳过；活动标签优先', () => {
    expect(pickIncognitoPage([{ id: 1, windowId: 2, active: true, incognito: true }], 'https://a.com/')).toBe(null)
    expect(pickIncognitoPage([t(1, 'https://a.com/'), t(2, 'https://a.com/', { active: true })], 'https://a.com/')).toMatchObject({ id: 2 })
  })
})

describe('pickIncognitoHost', () => {
  const t = (id: number, url: string, opts: { active?: boolean; incognito?: boolean } = {}) => ({
    id,
    windowId: 100 + id,
    url,
    active: opts.active ?? false,
    incognito: opts.incognito ?? true,
  })

  it('host 一致即命中（路径不限）——同站不同页往该窗口开新标签', () => {
    const cands = [t(1, 'https://bip-test.yonyoucloud.com/portal/home'), t(2, 'https://bip-test.yonyoucloud.com/portal/other', { active: true })]
    expect(pickIncognitoHost(cands, 'bip-test.yonyoucloud.com')).toMatchObject({ id: 2, windowId: 102 })
  })

  it('host 不一致（含子域）返回 null；空候选返回 null；普通标签不算', () => {
    expect(pickIncognitoHost([], 'a.com')).toBe(null)
    expect(pickIncognitoHost([t(1, 'https://b.com/')], 'a.com')).toBe(null)
    expect(pickIncognitoHost([t(1, 'https://x.a.com/')], 'a.com')).toBe(null)
    expect(pickIncognitoHost([t(1, 'https://a.com/', { incognito: false })], 'a.com')).toBe(null)
  })
})
