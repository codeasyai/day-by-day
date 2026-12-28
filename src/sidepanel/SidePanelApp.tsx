import { useEffect, useState } from 'react'
import { useStore } from '../shared/store'
import { todayView } from '../shared/schedule'
import { renderMarkdown } from '../shared/markdown'
import { ruleSummary } from '../shared/format'
import { openUrls } from '../shared/tabs'
import { NavSection } from './NavSection'
import type { Task } from '../shared/types'

/** 右侧分屏：工具栏图标点开、常驻跨标签页；内容=今日视图（勾选打卡/Go! 全开/任务详情），管理入口=头部右侧齿轮 */
export function SidePanelApp() {
  const tasks = useStore(s => s.tasks)
  const completions = useStore(s => s.completions)
  const loaded = useStore(s => s.loaded)
  const init = useStore(s => s.init)
  const toggleCompletion = useStore(s => s.toggleCompletion)
  const [now, setNow] = useState(() => new Date())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showDone, setShowDone] = useState(false) // 已完成默认折叠（开关在头部计数行），会话内记忆

  useEffect(() => {
    void init()
    // 侧栏常驻不关时，过期标记也要能"走到点"
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [init])

  const view = todayView(tasks, completions, now)
  const undoneSlots = view.rows.reduce((n, r) => n + r.slots.length, 0)
  const selected = selectedId === null ? null : (tasks.find(t => t.id === selectedId) ?? null)

  return (
    <main className="sidepanel">
      <header className="sidepanel-header">
        <span className="sidepanel-title">今天</span>
        <div className="sidepanel-header-right">
          {loaded && view.rows.length + view.done.length > 0 && (
            <span className="sidepanel-count-group">
              <span className="sidepanel-count">
                {undoneSlots > 0 ? `${undoneSlots} 项待办` : '全部完成 🎉'}
              </span>
              {view.done.length > 0 && (
                <button className="done-toggle" onClick={() => setShowDone(v => !v)}>
                  <span className={`done-toggle-arrow ${showDone ? 'open' : ''}`}>▸</span>
                  已完成 {view.done.length}
                </button>
              )}
            </span>
          )}
          {/* 管理入口：图标-only 齿轮，替代原底部“管理任务”按钮 */}
          <button
            className="btn-gear"
            title="管理任务"
            aria-label="管理任务"
            onClick={() => chrome.runtime.openOptionsPage()}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path
                fill="currentColor"
                d="M19.14,12.94c0.04-0.3,0.06-0.61,0.06-0.94c0-0.32-0.02-0.64-0.07-0.94l2.03-1.58c0.18-0.14,0.23-0.41,0.12-0.61 l-1.92-3.32c-0.12-0.22-0.37-0.29-0.59-0.22l-2.39,0.96c-0.5-0.38-1.03-0.7-1.62-0.94l-0.36-2.54c-0.04-0.24-0.24-0.41-0.48-0.41 h-3.84c-0.24,0-0.43,0.17-0.47,0.41l-0.36,2.54c-0.59,0.24-1.13,0.57-1.62,0.94l-2.39-0.96c-0.22-0.08-0.47,0-0.59,0.22L2.74,8.87 c-0.12,0.21-0.08,0.47,0.12,0.61l2.03,1.58c-0.05,0.3-0.09,0.63-0.09,0.94s0.02,0.64,0.07,0.94l-2.03,1.58 c-0.18,0.14-0.23,0.41-0.12,0.61l1.92,3.32c0.12,0.22,0.37,0.29,0.59,0.22l2.39-0.96c0.5,0.38,1.03,0.7,1.62,0.94l0.36,2.54 c0.05,0.24,0.24,0.41,0.48,0.41h3.84c0.24,0,0.44-0.17,0.47-0.41l0.36-2.54c0.59-0.24,1.13-0.56,1.62-0.94l2.39,0.96 c0.22,0.08,0.47,0,0.59-0.22l1.92-3.32c0.12-0.22,0.07-0.47-0.12-0.61L19.14,12.94z M12,15.6c-1.98,0-3.6-1.62-3.6-3.6 s1.62-3.6,3.6-3.6s3.6,1.62,3.6,3.6S13.98,15.6,12,15.6z"
              />
            </svg>
          </button>
        </div>
      </header>

      {!loaded ? (
        <p className="sidepanel-empty">加载中…</p>
      ) : view.rows.length + view.done.length === 0 ? (
        tasks.length === 0 ? (
          <div className="sidepanel-empty">
            <p>还没有周期任务</p>
            <button className="btn-primary" onClick={() => chrome.runtime.openOptionsPage()}>
              创建第一个任务
            </button>
          </div>
        ) : (
          <p className="sidepanel-empty">今天没有到期任务 ☕</p>
        )
      ) : (
        <ul className={`task-list ${selected ? 'with-detail' : ''}`}>
          {view.rows.map(({ task, slots }) => (
            <TaskRow
              key={task.id}
              task={task}
              slots={slots}
              active={selectedId === task.id}
              onCheck={() => void toggleCompletion(task.id, slots[0]!.time)}
              onTitleClick={() => setSelectedId(prev => (prev === task.id ? null : task.id))}
            />
          ))}
          {showDone &&
            view.done.map(({ task, times }) => (
              <DoneRow
                key={task.id}
                task={task}
                times={times}
                active={selectedId === task.id}
                onUncheck={time => void toggleCompletion(task.id, time)}
                onTitleClick={() => setSelectedId(prev => (prev === task.id ? null : task.id))}
              />
            ))}
        </ul>
      )}

      {selected !== null && <TaskDetail task={selected} onClose={() => setSelectedId(null)} />}

      {loaded && <NavSection />}
    </main>
  )
}

/** 下半部分的任务详情：周期/链接/备注（markdown 渲染 + 就地编辑） */function TaskDetail({ task, onClose }: { task: Task; onClose: () => void }) {
  const updateTask = useStore(s => s.updateTask)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  function startEdit(): void {
    setDraft(task.notes ?? '')
    setEditing(true)
  }

  async function saveNotes(): Promise<void> {
    const notes = draft.trim()
    await updateTask(task.id, { notes: notes === '' ? undefined : notes })
    setEditing(false)
  }

  return (
    <section className="task-detail">
      <header className="task-detail-header">
        <span className="task-detail-title">{task.name}</span>
        <button className="btn-ghost btn-mini" onClick={onClose}>
          收起
        </button>
      </header>
      <div className="task-detail-body">
        <div className="task-detail-row">
          <span className="task-detail-label">周期</span>
          <span>{ruleSummary(task.rule)}</span>
        </div>
        <div className="task-detail-row">
          <span className="task-detail-label">链接</span>
          {task.urls.length === 0 ? (
            <span className="task-detail-muted">无</span>
          ) : (
            <ul className="task-detail-urls">
              {task.urls.map(u => (
                <li key={u}>
                  <a href={u} target="_blank" rel="noreferrer">
                    {u}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="task-detail-notes">
          <div className="task-detail-notes-head">
            <span className="task-detail-label">备注</span>
            {!editing && (
              <button className="btn-ghost btn-mini" onClick={startEdit}>
                {(task.notes ?? '') !== '' ? '编辑' : '添加备注'}
              </button>
            )}
          </div>
          {editing ? (
            <div className="task-detail-edit">
              <textarea
                autoFocus
                value={draft}
                placeholder={'## 检查要点\n- 各组日清是否提交'}
                onChange={e => setDraft(e.target.value)}
              />
              <div className="task-detail-edit-actions">
                <button className="btn-ghost btn-mini" onClick={() => setEditing(false)}>
                  取消
                </button>
                <button className="btn-open btn-mini" onClick={() => void saveNotes()}>
                  保存
                </button>
              </div>
            </div>
          ) : (task.notes ?? '') !== '' ? (
            <div
              className="markdown-body"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(task.notes!) }}
            />
          ) : (
            <p className="task-detail-muted">还没有备注，点"添加备注"用 markdown 记下要点。</p>
          )}
        </div>
      </div>
    </section>
  )
}

/** 今日未完成行：同任务多时间点合并为一行，勾选 = 完成最早一个 */
function TaskRow(props: {
  task: Task
  slots: { time: string; status: 'pending' | 'overdue' }[]
  active: boolean
  onCheck: () => void
  onTitleClick: () => void
}) {
  const { task, slots, active, onCheck, onTitleClick } = props
  const anyOverdue = slots.some(s => s.status === 'overdue')
  return (
    <li className={`task-item ${active ? 'active' : ''}`}>
      <input type="checkbox" className="task-check" checked={false} onChange={onCheck} />
      <div className="task-body">
        <div className="task-name" title="点击查看详情" onClick={onTitleClick}>
          {task.name}
        </div>
        <div className="task-meta">
          {slots.map(s => (
            <span key={s.time} className={`task-time ${s.status === 'overdue' ? 'overdue' : ''}`}>
              {s.time}
            </span>
          ))}
          {anyOverdue && <span className="task-overdue">已过期</span>}
        </div>
      </div>
      {task.urls.length > 0 && (
        <button
          className="btn-open"
          title={`打开 ${task.urls.length} 个关联网页`}
          onClick={() => openUrls(task.urls)}
        >
          Go!
        </button>
      )}
    </li>
  )
}

/** 展开区里的已完成行：同任务已勾时间点合并一行，点单个时间点可精确取消 */
function DoneRow(props: {
  task: Task
  times: string[]
  active: boolean
  onUncheck: (time: string) => void
  onTitleClick: () => void
}) {
  const { task, times, active, onUncheck, onTitleClick } = props
  return (
    <li className={`task-item ${active ? 'active' : ''}`}>
      <input type="checkbox" className="task-check" checked disabled title="点时间点可取消" />
      <div className="task-body">
        <div className="task-name strike" title="点击查看详情" onClick={onTitleClick}>
          {task.name}
        </div>
        <div className="task-meta">
          <span className="done-label">已勾：</span>
          {times.map(time => (
            <button
              key={time}
              type="button"
              className="task-time done-slot"
              title="点击取消这个时间点"
              onClick={() => onUncheck(time)}
            >
              {time}
            </button>
          ))}
        </div>
      </div>
    </li>
  )
}
