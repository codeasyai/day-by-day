import type { TaskRule } from './types'

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'] // 下标 0 -> ISO 1（周一）
export { WEEKDAY_LABELS }

export function weekdayLabel(iso: number): string {
  return WEEKDAY_LABELS[iso - 1] ?? '?'
}

/** 规则的人话摘要：每天 11:00、16:00 / 每周二、四 09:30 · 仅工作日 */
export function ruleSummary(rule: TaskRule): string {
  const times = rule.times.join('、')
  const base =
    rule.kind === 'daily'
      ? `每天 ${times}`
      : `每周${(rule.weekdays ?? []).map(weekdayLabel).join('、') || '—'} ${times}`
  return rule.workdaysOnly ? `${base} · 仅工作日` : base
}
