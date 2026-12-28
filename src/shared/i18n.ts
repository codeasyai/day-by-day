/**
 * Lightweight UI localization.
 * The browser UI language is detected once at startup. Chinese variants use zh-CN;
 * every other language falls back to English. No user data or language preference
 * is sent anywhere.
 */
const zhToEn: Record<string, string> = {
  '今天': 'Today', 'day by day · 任务管理': 'day by day · Settings', '任务管理': 'Settings', '还没有任务，点右上角\"新建任务\"开始。': 'No tasks yet. Select \"New task\" to get started.', '今天没有到期任务 ☕': 'Nothing due today ☕',
  '还没有周期任务': 'No recurring tasks yet', '创建第一个任务': 'Create your first task',
  '全部完成 🎉': 'All done 🎉', '收起': 'Hide', '管理任务': 'Manage tasks',
  '编辑': 'Edit', '保存': 'Save', '取消': 'Cancel', '删除': 'Delete',
  '确认删除': 'Confirm delete', '加载中…': 'Loading…', '周期': 'Schedule',
  '备注': 'Notes', '链接': 'Links', '已勾：': 'Done: ', '已过期': 'Overdue',
  '无': 'None', '添加备注': 'Add a note', '用 markdown 记下要点。': 'Capture details in Markdown.',
  '点击查看详情': 'Click to view details', '点时间点可取消': 'Click a time slot to undo',
  '去开启': 'Enable it', '便签': 'Notes', '命令': 'Commands', '网页': 'Websites',
  '管理页': 'Manage', '全部': 'All', '添加': 'Add',
  '还没有便签，去': 'No notes yet. Go to ', '还没有常用命令，去': 'No saved commands yet. Go to ',
  '还没有常用网页，去': 'No saved websites yet. Go to ',
  '没有匹配的便签': 'No matching notes', '没有匹配的命令': 'No matching commands',
  '没有匹配的网页': 'No matching websites', '已复制': 'Copied',
  '无痕': 'Incognito', '导航页签': 'Navigation tabs', '复制网址': 'Copy URL',
  '新建任务': 'New task', '每周': 'Weekly', '每天': 'Daily',
  '添加便签': 'Add note', '添加命令': 'Add command', '添加网页': 'Add website',
  '导入备份': 'Import backup', '导出备份': 'Export backup',
  '备份与分享': 'Backup & share', '常用网页': 'Quick links', '命令收藏': 'Saved commands',
  '启用': 'Enabled', '已停用': 'Disabled', '上移': 'Move up', '下移': 'Move down',
  '仅工作日（跳过周末）': 'Weekdays only (skip weekends)',
  '任务名称': 'Task name', '名称': 'Name', '内容（点侧栏卡片原样复制到剪贴板，可多行）': 'Content (click a sidebar card to copy; multiple lines supported)',
  '备注（markdown，可大段；今天视图点任务名可看/可改）': 'Notes (Markdown; view or edit from Today)',
  '标签（逗号、顿号或空格分隔，可多个；侧栏点标签过滤）': 'Tags (comma or space separated)',
  '网址（没写 http(s):// 自动按 https:// 处理）': 'URL (https:// is added when omitted)',
  '到点时间（可多个，如 11:00、16:00、19:00 各提醒一轮）': 'Due times (e.g. 11:00, 16:00, 19:00)',
  '周期规则': 'Schedule', '关联网页（可多个，一键全开）': 'Linked websites (open all at once)',
  '每周任务至少选一个星期几': 'Select at least one weekday for a weekly task',
  '任务名称不能为空': 'Task name is required', '内容不能为空': 'Content is required',
  '名称不能为空': 'Name is required', '命令不能为空': 'Command is required',
  '网址不能为空': 'URL is required', '请至少填写一个有效的到点时间': 'Enter at least one valid due time',
  '时间重复或无效，请检查时间列表': 'Duplicate or invalid time. Check the time list.',
  '当前没有到点任务，这就收工 🎉': 'Nothing due right now. You are all caught up 🎉',
  '⏰ 到点了': '⏰ Time is up', '完成': 'Done',
  '每天': 'Daily', '工作日': 'Weekdays',
  '搜索网页…': 'Search websites…', '搜索命令（名称/内容/标签）…': 'Search commands (name/content/tags)…',
  '搜索便签（名称/内容/标签）…': 'Search notes (name/content/tags)…',
  '合并追加': 'Merge & append', '替换全部': 'Replace all', '确认导入': 'Confirm import',
  '新建任务': 'New task', '添加时间': '+ Add time', '添加链接': '+ Add link',
}
const dynamic: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
  [/^(\d+) 项待办$/, m => `${m[1]} tasks left`],
  [/^(\d+) 项待处理$/, m => `${m[1]} items need attention`],
  [/^已完成 (\d+)$/, m => `${m[1]} completed`],
  [/^打开 (\d+) 个关联网页$/, m => `Open ${m[1]} linked websites`],
]
export type AppLanguage = 'zh-CN' | 'en'
export function getAppLanguage(): AppLanguage {
  const browserLanguage = typeof chrome !== 'undefined' ? chrome.i18n?.getUILanguage?.() : navigator.language
  const language = (browserLanguage || navigator.language || 'en').toLowerCase()
  return language.startsWith('zh') ? 'zh-CN' : 'en'
}
export function applyAppLanguage(root: HTMLElement = document.documentElement): AppLanguage {
  const language = getAppLanguage()
  root.lang = language
  document.documentElement.lang = language
  const title = document.title
  if (language === 'en') {
    document.title = title.replace('任务管理', 'Settings').replace('到点了', 'Time is up')
    const translate = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const original = node.textContent || ''
        const trimmed = original.trim()
        if (!trimmed) return
        let result = zhToEn[trimmed]
        if (!result) for (const [pattern, render] of dynamic) {
          const match = trimmed.match(pattern)
          if (match) { result = render(match); break }
        }
        if (result) node.textContent = original.replace(trimmed, result)
      }
    }
    const walk = (element: Element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      let node: Node | null
      while ((node = walker.nextNode())) translate(node)
      element.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el => {
        for (const attr of ['placeholder', 'title', 'aria-label']) {
          const value = el.getAttribute(attr)
          if (value && zhToEn[value]) el.setAttribute(attr, zhToEn[value])
        }
      })
    }
    walk(root)
    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'characterData' && record.target.parentElement) translate(record.target)
        record.addedNodes.forEach(node => {
          if (node.nodeType === Node.TEXT_NODE) translate(node)
          else if (node instanceof Element) walk(node)
        })
      }
    })
    observer.observe(root, { childList: true, subtree: true, characterData: true })
  }
  return language
}
