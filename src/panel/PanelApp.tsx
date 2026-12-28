import { useEffect, useRef, useState } from 'react'
import { useStore } from '../shared/store'
import { todayView } from '../shared/schedule'
import { openUrls } from '../shared/tabs'
import { loadData, saveData } from '../shared/storage'

/** 提醒小窗：只列“已到点还没勾”的任务；全部处理完自动关 */
export function PanelApp() {
  const tasks = useStore(s => s.tasks)
  const completions = useStore(s => s.completions)
  const init = useStore(s => s.init)
  const toggleCompletion = useStore(s => s.toggleCompletion)
  const [now, setNow] = useState(() => new Date())
  const closingRef = useRef(false)

  useEffect(() => {
    void init()
    void registerWindow()
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [init])

  // 到点未勾的任务行：同任务合并一行，只列已到点的时间，"完成"勾最早到点那个
  const dueRows = todayView(tasks, completions, now)
    .rows.map(r => ({ ...r, overdue: r.slots.filter(s => s.status === 'overdue') }))
    .filter(r => r.overdue.length > 0)
  // 全部处理完 → 1.5s 后自动关窗（只关一次）
  useEffect(() => {
    if (dueRows.length === 0 && tasks.length > 0 && !closingRef.current) {
      closingRef.current = true
      const timer = setTimeout(() => window.close(), 1500)
      return () => clearTimeout(timer)
    }
  }, [dueRows.length, tasks.length])

  return (
    <main className="panel">
      <header className="panel-header">
        <span className="panel-title">⏰ 到点了</span>
        {dueRows.length > 0 && <span className="panel-count">{dueRows.length} 项待处理</span>}
      </header>

      {dueRows.length === 0 ? (
        <p className="panel-empty">当前没有到点任务，这就收工 🎉</p>
      ) : (
        <ul className="panel-list">
          {dueRows.map(({ task, overdue }) => (
            <li key={task.id} className="panel-item">
              <div className="panel-item-main">
                <div className="panel-item-name">{task.name}</div>
                <div className="panel-item-time">{overdue.map(s => s.time).join('、')} 到点</div>
              </div>
              {task.urls.length > 0 && (
                <button className="btn-open" onClick={() => openUrls(task.urls)}>
                  Go!
                </button>
              )}
              <button
                className="btn-done"
                onClick={() => void toggleCompletion(task.id, overdue[0]!.time)}
              >
                Done
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

/** 把自己的 window id 记进 storage，SW 据此“已开着就聚焦不重开” */
async function registerWindow(): Promise<void> {
  try {
    const win = await chrome.windows.getCurrent()
    if (win.id === undefined) return
    const data = await loadData()
    if (data.panelWindowId === win.id) return
    await saveData({ ...data, panelWindowId: win.id })
  } catch {
    // 取不到就算了，SW 新建时也会记
  }
}
