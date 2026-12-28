/** 一键全开任务的关联网页：各扩展页（sidepanel/panel/options）共用 */
export function openUrls(urls: string[]): void {
  for (const u of urls) void chrome.tabs.create({ url: u })
}

/** 无痕打开方式（卡片点击与悬停按钮）：'smart'＝按需复用（点击缺省）；'new-window'＝全新无痕窗口；
 * 'tab-in-window'＝本窗口（同站已开的无痕窗口）新页签 */
export type IncognitoOpenMode = 'smart' | 'new-window' | 'tab-in-window'

/** 无痕打开结果：focused=聚焦了已有同页无痕标签页；opened=新开（已有同站窗口里开新标签，或全新无痕窗口）；
 * blocked=扩展未被允许在无痕模式运行（看不到无痕窗口），已降级新开；failed=无痕窗口创建失败 */
export type IncognitoOpenResult = 'focused' | 'opened' | 'blocked' | 'failed'

/**
 * 无痕窗口打开单个网址（侧栏无痕导航卡片用）。
 * mode 'smart'（缺省）：按需三级——
 *   1) 同页无痕标签已开（host+路径+查询一致）→ 聚焦它，什么都不新开；
 *   2) 同 host 无痕标签开着但页面不同 → 在那个无痕窗口里新开一个标签；
 *   3) 连同 host 的无痕标签都没有 → 新开无痕窗口。
 * mode 'new-window'：跳过匹配，总是新开无痕窗口（卡片「新窗」按钮）。
 * mode 'tab-in-window'：同站无痕窗口里开新标签；没有该窗口则新开（卡片「新标签」按钮）。
 * 复用前提：tabs 权限（读标签 URL）＋用户在扩展详情页勾「允许在无痕模式下启用」——
 * 扩展默认看不到无痕窗口，未勾选时降级为总是新开窗口（返回 'blocked' 供 UI 提示），不视为失败。
 * 返回 'failed' 由调用方显示错误——不静默回退普通打开（隐私动机，不能把访问记进历史）。
 */
export async function openUrlIncognito(
  url: string,
  mode: IncognitoOpenMode = 'smart',
): Promise<IncognitoOpenResult> {
  if (mode === 'new-window') return (await createIncognito(url)) ? 'opened' : 'failed'

  let allowed = false
  try {
    allowed = await chrome.extension.isAllowedIncognitoAccess()
  } catch {
    allowed = false // API 不可用视为未允许
  }
  if (allowed) {
    const tabs = await chrome.tabs.query({})
    if (mode === 'smart') {
      // 1) 同页已开：聚焦，什么都不新开
      const same = pickIncognitoPage(tabs, url)
      if (same?.id !== undefined) {
        try {
          await chrome.tabs.update(same.id, { active: true })
          if (same.windowId !== undefined) {
            await chrome.windows.update(same.windowId, { focused: true })
          }
          return 'focused'
        } catch {
          // 标签/窗口可能在查询后已被关闭：走后面的兜底
        }
      }
    }
    // 同站无痕窗口：smart 的第 2 级（同站不同页）与 tab-in-window 的目标一致
    const host = hostOf(url)
    const hostTab = host === null ? null : pickIncognitoHost(tabs, host)
    if (hostTab?.windowId !== undefined) {
      try {
        await chrome.tabs.create({ url, windowId: hostTab.windowId, active: true })
        await chrome.windows.update(hostTab.windowId, { focused: true })
        return 'opened'
      } catch {
        // 窗口可能在查询后已被关闭：兜底走新开窗口
      }
    }
  }
  const opened = await createIncognito(url)
  if (!opened) return 'failed'
  // 想复用但看不到无痕窗口（未勾「允许在无痕模式下启用」）：降级新开，UI 据此提示
  return allowed ? 'opened' : 'blocked'
}

/** windows API 免权限、也无需扩展「在无痕模式下启用」；无痕被禁用（如企业策略）时创建失败 */
async function createIncognito(url: string): Promise<boolean> {
  try {
    await chrome.windows.create({ url, incognito: true, focused: true })
    return true
  } catch {
    return false
  }
}

/** 取 URL 的 host（含显式端口；默认端口被 URL 规范剥掉）；解析不了返回 null。纯函数带单测 */
export function hostOf(url: string): string | null {
  return toUrl(url)?.host ?? null
}

function toUrl(url: string): URL | null {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

/** 无痕标签候选：chrome.tabs.Tab 的结构子集（便于纯函数单测，不依赖 chrome 类型） */
export interface IncognitoTabCandidate {
  id?: number
  windowId?: number
  active?: boolean
  url?: string
  incognito?: boolean
}

/** 活动标签优先挑选（聚焦时少一次页面切换），其余按查询顺序取第一个 */
function bestOf(matches: IncognitoTabCandidate[]): IncognitoTabCandidate | null {
  let best: IncognitoTabCandidate | null = null
  for (const t of matches) {
    if (best === null || (t.active === true && best.active !== true)) best = t
  }
  return best
}

/**
 * 同页无痕标签：host+路径+查询全等才算（hash 忽略）——「这个页面已经开着」。
 * 纯函数带单测。
 */
export function pickIncognitoPage(
  candidates: IncognitoTabCandidate[],
  url: string,
): IncognitoTabCandidate | null {
  const base = toUrl(url)
  if (base === null) return null
  return bestOf(
    candidates.filter(t => {
      if (t.incognito !== true || t.url === undefined) return false
      const u = toUrl(t.url)
      return (
        u !== null && u.host === base.host && u.pathname === base.pathname && u.search === base.search
      )
    }),
  )
}

/**
 * 同 host 无痕标签（https://bip-test.yonyoucloud.com 这部分一致即可，路径不限）——
 * 用于「同站已有无痕窗口、但页面不同」时往该窗口里开新标签。纯函数带单测。
 */
export function pickIncognitoHost(
  candidates: IncognitoTabCandidate[],
  host: string,
): IncognitoTabCandidate | null {
  return bestOf(
    candidates.filter(
      t => t.incognito === true && t.url !== undefined && hostOf(t.url) === host,
    ),
  )
}

/** 补协议头：没写 http(s):// 的一律按 https:// 处理（任务关联网页、导航网址共用） */
export function normalizeUrl(raw: string): string {
  const u = raw.trim()
  if (u === '') return ''
  return /^https?:\/\//i.test(u) ? u : `https://${u}`
}
