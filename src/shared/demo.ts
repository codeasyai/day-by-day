import type { DayAndDayData } from './types'

function scheduledTime(now: Date, hoursAhead: number): string {
  const hour = (now.getHours() + hoursAhead) % 24
  return `${String(hour).padStart(2, '0')}:00`
}

/** Build localized sample content for a genuinely new installation. */
export function createDemoData(browserLanguage: string, now: Date = new Date()): DayAndDayData {
  const isChinese = browserLanguage.toLowerCase().startsWith('zh')
  const prefix = isChinese ? '【示例】' : '[Demo] '

  return {
    tasks: [
      {
        id: 'demo-task-daily-priorities',
        name: isChinese ? `${prefix}整理今日重点` : `${prefix}Review today's priorities`,
        rule: { kind: 'daily', times: [scheduledTime(now, 1)] },
        urls: ['https://github.com/codeasyai/day-by-day'],
        notes: isChinese
          ? '列出今天最重要的三件事，完成后记得打卡。'
          : 'Write down the three most important things today and check them off as you finish.',
        enabled: true,
        createdAt: now.getTime(),
      },
      {
        id: 'demo-task-weekly-review',
        name: isChinese ? `${prefix}每周回顾` : `${prefix}Weekly review`,
        rule: { kind: 'weekly', weekdays: [1, 5], times: [scheduledTime(now, 3)] },
        urls: ['https://developer.chrome.com/docs/extensions/'],
        notes: isChinese
          ? '回顾本周进展，记录成果和下周需要跟进的事项。'
          : 'Review this week, capture wins, and note what needs follow-up next week.',
        enabled: true,
        createdAt: now.getTime(),
      },
    ],
    completions: {},
    reminders: {},
    lastBatchIds: [],
    sites: [
      {
        id: 'demo-site-project',
        name: isChinese ? `${prefix}day by day 项目` : `${prefix}day by day project`,
        url: 'https://github.com/codeasyai/day-by-day',
        tags: [isChinese ? '示例' : 'demo', isChinese ? '开发' : 'development'],
        incognito: false,
      },
      {
        id: 'demo-site-chrome-docs',
        name: isChinese ? `${prefix}Chrome 扩展文档` : `${prefix}Chrome extension docs`,
        url: 'https://developer.chrome.com/docs/extensions/',
        tags: [isChinese ? '示例' : 'demo', isChinese ? '文档' : 'docs'],
        incognito: false,
      },
    ],
    commands: [
      {
        id: 'demo-command-git-status',
        name: isChinese ? `${prefix}查看 Git 状态` : `${prefix}Check Git status`,
        cmd: 'git status --short',
        tags: [isChinese ? '示例' : 'demo', 'git'],
      },
    ],
    notes: [
      {
        id: 'demo-note-getting-started',
        name: isChinese ? `${prefix}快速上手` : `${prefix}Getting started`,
        content: isChinese
          ? '这是示例便签。你可以编辑、复制或删除它，也可以添加自己的便签。\n\n试试在侧边栏点击卡片复制内容。'
          : 'This is a sample note. Edit, copy, or delete it, or add your own notes.\n\nTry clicking this card in the sidebar to copy its contents.',
        tags: [isChinese ? '示例' : 'demo', isChinese ? '入门' : 'getting-started'],
      },
    ],
  }
}
