import { initializeDemoDataIfEmpty, loadData, saveData, subscribeData } from '../shared/storage'
import { dueForReminder, pendingTodayCount, unremindedDueSlots } from '../shared/reminders'
import { dateKey, slotKey } from '../shared/schedule'
import type { DayAndDayData, Task } from '../shared/types'

const TICK = 'tick'
const NOTIF_ID = 'day-by-day-due'
const LEGACY_NOTIF_ID = 'day-and-day-due'

chrome.runtime.onInstalled.addListener(details => {
  void (async () => {
    if (details.reason === 'update') {
      await chrome.notifications.clear(LEGACY_NOTIF_ID)
    }
    if (details.reason === 'install') {
      await initializeDemoDataIfEmpty(chrome.i18n.getUILanguage())
    }
    await ensureAlarm()
  })()
})
chrome.runtime.onStartup.addListener(() => void onStartup())

// 点击工具栏图标 = 打开/收起右侧分屏（替代原 popup；两者互斥，不能同时设 default_popup）
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })

// SW 被 MV3 空闲杀掉后由 alarm 唤醒；一切状态以 storage 为准，这里只刷新展示
void refreshBadge()

async function ensureAlarm(): Promise<void> {
  await chrome.alarms.create(TICK, { periodInMinutes: 1 })
  await refreshBadge()
}

/**
 * 浏览器启动：错过的到点任务只进角标与今日列表，不补弹、不补通知——
 * 把“启动时已过点且未提醒”的时间点标记为已提醒即可。
 */
async function onStartup(): Promise<void> {
  await ensureAlarm()
  const data = await loadData()
  const now = new Date()
  const missed = dueForReminder(data, now)
  if (missed.length === 0) return
  const reminders = { ...(data.reminders ?? {}) }
  for (const t of missed) markReminded(reminders, t.id, unremindedDueSlots(t, data, now))
  await saveData({ ...data, reminders })
}

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === TICK) void onTick()
})

async function onTick(): Promise<void> {
  const data = await loadData()
  const now = new Date()
  const due = dueForReminder(data, now)
  // 先取这一轮到点的时间点，再落库标记，避免标记后查不回来
  const slotsOf = new Map(due.map(t => [t.id, unremindedDueSlots(t, data, now)]))

  if (due.length > 0) {
    const reminders = { ...(data.reminders ?? {}) }
    for (const t of due) markReminded(reminders, t.id, slotsOf.get(t.id) ?? [])
    await saveData({
      ...data,
      reminders,
      lastBatchIds: due.map(t => t.id),
    })
    await fireNotification(due, slotsOf)
    await openOrFocusPanel()
  }

  await refreshBadge()
}

/** 把这一轮到点的时间点记为已提醒（同任务同时间点同天最多一轮） */
function markReminded(
  reminders: Record<string, string[]>,
  taskId: string,
  keys: string[],
): void {
  if (keys.length === 0) return
  reminders[taskId] = [...new Set([...(reminders[taskId] ?? []), ...keys])].sort()
}

/** 通知文案按时间点列：任务名(时间点、…)；单时间点不加括号 */
async function fireNotification(
  due: Task[],
  slotsOf: Map<string, string[]>,
): Promise<void> {
  const parts = due.map(t => {
    const times = (slotsOf.get(t.id) ?? []).map(k => k.split('#')[1] ?? '')
    return times.length === 1 ? t.name : `${t.name}(${times.join('、')})`
  })
  const slotCount = [...slotsOf.values()].reduce((n, ks) => n + ks.length, 0)
  const isChinese = chrome.i18n.getUILanguage().toLowerCase().startsWith('zh')
  await chrome.notifications.create(NOTIF_ID, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: isChinese ? 'day by day · 到点了' : 'day by day · Time is up',
    message: isChinese
      ? (slotCount === 1 ? parts.join('、') : `${slotCount} 个时间点到点：${parts.join('、')}`)
      : (slotCount === 1 ? parts.join(', ') : `${slotCount} reminders are due: ${parts.join(', ')}`),
    priority: 2,
    requireInteraction: true, // 常驻不自动消失，贴合“醒目”
  })
}

/** 点通知 = 打开该批任务全部（今天还没全勾完的）关联网页 */
chrome.notifications.onClicked.addListener(id => {
  if (id !== NOTIF_ID) return
  void (async () => {
    void chrome.notifications.clear(id)
    const data = await loadData()
    const day = dateKey(new Date())
    for (const tid of data.lastBatchIds ?? []) {
      const t = data.tasks.find(x => x.id === tid)
      if (!t) continue
      const done = new Set(data.completions[tid] ?? [])
      if (t.rule.times.every(time => done.has(slotKey(day, time)))) continue
      for (const u of t.urls) void chrome.tabs.create({ url: u })
    }
  })()
})

async function refreshBadge(): Promise<void> {
  const data = await loadData()
  const n = pendingTodayCount(data, new Date())
  if (n > 0) {
    await chrome.action.setBadgeText({ text: String(n) })
    await chrome.action.setBadgeBackgroundColor({ color: '#dc2626' })
  } else {
    await chrome.action.setBadgeText({ text: '' })
  }
}

// 打卡即时清角标（sidepanel/panel/options 勾选 → storage 变化 → 这里刷新）
subscribeData(() => void refreshBadge())

/**
 * 提醒小窗：已开着就聚焦置顶，否则在最近焦点窗口右下角弹一个新的。
 * 不申请 "tabs" 权限（会有“读取浏览记录”警告），用 storage 记 panelWindowId 去重。
 */
async function openOrFocusPanel(): Promise<void> {
  const url = chrome.runtime.getURL('panel.html')

  const data = await loadData()
  const knownId = data.panelWindowId
  if (typeof knownId === 'number') {
    try {
      const win = await chrome.windows.get(knownId)
      if (win.type === 'popup' && win.id !== undefined) {
        await chrome.windows.update(win.id, { focused: true, drawAttention: true })
        return
      }
    } catch {
      // 窗口已关，走新建
    }
  }

  let left: number | undefined
  let top: number | undefined
  try {
    const active = await chrome.windows.getLastFocused()
    if (active.width !== undefined && active.height !== undefined) {
      left = Math.max(0, (active.left ?? 0) + active.width - 420)
      top = Math.max(0, (active.top ?? 0) + active.height - 380)
    }
  } catch {
    // 取不到就交给系统摆位
  }

  const win = await chrome.windows.create({
    url,
    type: 'popup',
    width: 400,
    height: 360,
    focused: true,
    ...(left !== undefined && top !== undefined ? { left, top } : {}),
  })
  if (win.id !== undefined) {
    await saveData({ ...(await loadData()), panelWindowId: win.id })
  }
}
