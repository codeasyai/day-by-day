/**
 * Lightweight UI localization.
 * The browser UI language is detected once at startup. Chinese variants use zh-CN;
 * every other language falls back to English. No user data or language preference
 * is sent anywhere.
 */
const zhToEn: Record<string, string> = {
  '今天': 'Today', 'day by day · 任务管理': 'day by day · Settings', '任务管理': 'Settings', '还没有任务，点右上角"新建任务"开始。': 'No tasks yet. Select "New task" to get started.', '今天没有到期任务 ☕': 'Nothing due today ☕',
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
  '工作日': 'Weekdays',
  '搜索网页…': 'Search websites…', '搜索命令（名称/内容/标签）…': 'Search commands (name/content/tags)…',
  '搜索便签（名称/内容/标签）…': 'Search notes (name/content/tags)…',
  '合并追加': 'Merge & append', '替换全部': 'Replace all', '确认导入': 'Confirm import',
  '添加时间': '+ Add time', '添加链接': '+ Add link',
  '已完成': 'Completed', '个链接': ' links', '有备注': 'Has notes',
  '还没有任务，点右上角"新建任务"开始。': 'No tasks yet. Select "New task" in the top-right corner to get started.',
  '还没有常用网页，点右上角“添加网页”把常去的网址收进来；侧栏会显示成带搜索和标签过滤的网格。': 'No quick links yet. Select "Add website" to save frequently visited sites. They will appear in a searchable, tag-filtered grid in the sidebar.',
  '还没有常用命令，点右上角“添加命令”把常敲的命令收进来；侧栏命令页签点卡片即复制。': 'No saved commands yet. Select "Add command" to save frequently used commands. Click a command card in the sidebar to copy it.',
  '还没有便签，点右上角“添加便签”把随手记的文本收进来；侧栏便签页签点卡片即复制。': 'No notes yet. Select "Add note" to save text snippets. Click a note card in the sidebar to copy it.',
  '把任务、常用网页、命令和便签导出成一个 JSON 文件，用来备份或发给别人导入；打卡记录只存本机，不进文件。': 'Export tasks, quick links, commands, and notes to a JSON file for backup or sharing. Completion history stays on this device and is not included.',
  '导出于': 'Exported on', '包含': 'Includes', '个任务': ' tasks', '个常用网页': ' quick links', '条命令': ' commands', '条便签': ' notes',
  '任务、常用网页、命令和便签都以文件为准，浏览器里现有的全部清掉（打卡记录保留）。适合恢复自己的备份。': 'Replace all tasks, quick links, commands, and notes with the file contents. Existing browser data will be cleared; completion history is retained. Best for restoring your own backup.',
  '不动现有的任务、网页、命令和便签，只追加文件里多出来的。适合导入别人分享的配置。': 'Keep existing tasks, links, commands, and notes, and add only items from the file that are not already present. Best for importing a shared setup.',
  '⚠ 替换后现有任务、常用网页、命令、便签全部丢失，以文件为准；打卡记录保留（被换掉的任务除外）。': '⚠ Replacing will remove existing tasks, quick links, commands, and notes in favor of the file. Completion history is retained except for replaced tasks.',
  '今天': 'Today', '今天没有到期任务 ☕': 'Nothing due today ☕',
  '还没有备注，点"添加备注"用 markdown 记下要点。': 'No notes yet. Select "Add a note" to capture details in Markdown.',
  '点击取消这个时间点': 'Click to undo this time slot',
  '导航页签': 'Navigation tabs', '无痕': 'Incognito', '去开启': 'Enable it',
  '没有匹配的网页': 'No matching websites', '没有匹配的命令': 'No matching commands', '没有匹配的便签': 'No matching notes',
  '还没有常用网页，去': 'No quick links yet. Go to ', '还没有常用命令，去': 'No saved commands yet. Go to ', '还没有便签，去': 'No notes yet. Go to ',
  '网址复制失败': 'URL copy failed', '复制失败，请打开卡片悬停全文手动复制': 'Copy failed. Open the card and hover to copy the full text manually.',
  '复制失败，请打开卡片手动拖选复制': 'Copy failed. Open the card and select the text manually.',
  '本窗口新页签打开': 'Open in a new tab in this window', '全新无痕窗口打开': 'Open in a new incognito window',
  '允许在无痕模式下启用': 'Allow in Incognito', '无痕窗口打开失败，无痕模式可能被浏览器禁用': 'Could not open an incognito window. Incognito mode may be disabled by the browser.',
  '已新开无痕窗口。想自动复用已打开的同站无痕窗口，需在扩展详情页勾选': 'Opened a new incognito window. To reuse an existing incognito window for this site, enable this option on the extension details page:',
  '侧栏': 'sidebar', '网址': 'URL', '点击按需复用：同页聚焦/同站不同页开新标签/否则新开无痕窗口': 'Click to reuse intelligently: focus the same page, open a new tab in the same site, or open a new incognito window',
}
const dynamic: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
  [/^(\d+) 项待办$/, m => m[1] + ' tasks left'],
  [/^(\d+) 项待处理$/, m => m[1] + ' items need attention'],
  [/^已完成 (\d+)$/, m => m[1] + ' completed'],
  [/^打开 (\d+) 个关联网页$/, m => 'Open ' + m[1] + ' linked websites'],
]
export type AppLanguage = 'zh-CN' | 'en'

/** Translate one complete Chinese UI string while preserving surrounding whitespace. */
export function translateText(value: string, language: AppLanguage): string {
  if (language !== 'en') return value
  const trimmed = value.trim()
  if (trimmed === '') return value

  let translated = zhToEn[trimmed]
  if (!translated) {
    for (const [pattern, render] of dynamic) {
      const match = trimmed.match(pattern)
      if (match) {
        translated = render(match)
        break
      }
    }
  }
  return translated === undefined ? value : value.replace(trimmed, translated)
}

const translatedAttributes = ['placeholder', 'title', 'aria-label'] as const

function translateElementAttributes(element: Element): void {
  for (const attribute of translatedAttributes) {
    const value = element.getAttribute(attribute)
    if (value === null) continue
    const translated = translateText(value, 'en')
    if (translated !== value) element.setAttribute(attribute, translated)
  }
}

export function getAppLanguage(): AppLanguage {
  const browserLanguage =
    typeof chrome !== 'undefined' ? chrome.i18n?.getUILanguage?.() : navigator.language
  const language = (browserLanguage || navigator.language || 'en').toLowerCase()
  return language.startsWith('zh') ? 'zh-CN' : 'en'
}

export function applyAppLanguage(root: HTMLElement = document.documentElement): AppLanguage {
  const language = getAppLanguage()
  root.lang = language
  document.documentElement.lang = language

  if (language !== 'en') return language

  document.title = document.title
    .replace('任务管理', 'Settings')
    .replace('到点了', 'Time is up')

  const translateNode = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const original = node.textContent || ''
      const translated = translateText(original, language)
      if (translated !== original) node.textContent = translated
    } else if (node instanceof Element) {
      walk(node)
    }
  }

  const walk = (element: Element): void => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    let node: Node | null
    while ((node = walker.nextNode())) translateNode(node)

    translateElementAttributes(element)
    element.querySelectorAll('[placeholder],[title],[aria-label]').forEach(translateElementAttributes)
  }

  walk(root)

  // React can update text and accessibility attributes after the first render.
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') {
        translateNode(record.target)
      } else if (record.type === 'attributes' && record.target instanceof Element) {
        translateElementAttributes(record.target)
      } else {
        record.addedNodes.forEach(translateNode)
      }
    }
  })
  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...translatedAttributes],
  })

  return language
}
