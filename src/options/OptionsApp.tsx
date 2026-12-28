import { useEffect, useRef, useState } from 'react'
import { useStore, type CommandInput, type NoteInput, type SiteInput, type TaskInput } from '../shared/store'
import { ruleSummary, WEEKDAY_LABELS } from '../shared/format'
import { collectTags, parseTags } from '../shared/nav'
import { normalizeUrl, openUrls } from '../shared/tabs'
import {
  backupFileName,
  exportPayload,
  formatExportedAt,
  parseBackupFile,
  type ParsedBackup,
} from '../shared/backup'
import type { Command, Note, Site, Task } from '../shared/types'

export function OptionsApp() {
  const tasks = useStore(s => s.tasks)
  const sites = useStore(s => s.sites)
  const commands = useStore(s => s.commands)
  const notes = useStore(s => s.notes)
  const loaded = useStore(s => s.loaded)
  const init = useStore(s => s.init)
  const updateTask = useStore(s => s.updateTask)
  const removeTask = useStore(s => s.removeTask)
  const moveSite = useStore(s => s.moveSite)
  const removeSite = useStore(s => s.removeSite)
  const moveCommand = useStore(s => s.moveCommand)
  const removeCommand = useStore(s => s.removeCommand)
  const moveNote = useStore(s => s.moveNote)
  const removeNote = useStore(s => s.removeNote)
  const applyImported = useStore(s => s.applyImported)

  const [editing, setEditing] = useState<{ task: Task | null } | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [editingSite, setEditingSite] = useState<{ site: Site | null } | null>(null)
  const [confirmDeleteSiteId, setConfirmDeleteSiteId] = useState<string | null>(null)
  const [editingCommand, setEditingCommand] = useState<{ command: Command | null } | null>(null)
  const [confirmDeleteCommandId, setConfirmDeleteCommandId] = useState<string | null>(null)
  const [editingNote, setEditingNote] = useState<{ note: Note | null } | null>(null)
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingImport, setPendingImport] = useState<ParsedBackup | null>(null)
  const [importFileName, setImportFileName] = useState('')
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge')
  const [importError, setImportError] = useState('')

  useEffect(() => {
    void init()
  }, [init])

  function exportBackup(): void {
    const blob = new Blob(
      [JSON.stringify(exportPayload({ tasks, sites, commands, notes }), null, 2)],
      {
        type: 'application/json',
      },
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = backupFileName()
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onImportFileChosen(file: File): Promise<void> {
    setImportError('')
    setPendingImport(null)
    const result = parseBackupFile(await file.text())
    if (!result.ok) {
      setImportError(result.error)
      return
    }
    setImportFileName(file.name)
    // 默认合并追加：不破坏现有数据；恢复自己的备份时在面板里选「替换全部」
    setImportMode('merge')
    setPendingImport(result.backup)
  }

  async function confirmImport(): Promise<void> {
    if (pendingImport === null) return
    await applyImported(pendingImport, importMode)
    setPendingImport(null)
    setImportError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function cancelImport(): void {
    setPendingImport(null)
    setImportError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <main className="options">
      <header className="options-header">
        <h1>day by day · 任务管理</h1>
        {editing === null && (
          <button className="btn-primary" onClick={() => setEditing({ task: null })}>
            新建任务
          </button>
        )}
      </header>

      {editing !== null ? (
        <TaskForm
          key={editing.task?.id ?? 'new'}
          initial={editing.task}
          onCancel={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      ) : !loaded ? (
        <p className="muted">加载中…</p>
      ) : tasks.length === 0 ? (
        <p className="muted">还没有任务，点右上角"新建任务"开始。</p>
      ) : (
        <ul className="task-rows">
          {tasks.map(t => (
            <li key={t.id} className={`task-row ${t.enabled ? '' : 'disabled'}`}>
              <div className="task-row-main">
                <div className="task-row-name">{t.name}</div>
                <div className="task-row-meta">
                  <span>{ruleSummary(t.rule)}</span>
                  {t.urls.length > 0 && <span> · {t.urls.length} 个链接</span>}
                  {(t.notes ?? '') !== '' && <span> · 有备注</span>}
                  {!t.enabled && <span className="tag-off">已停用</span>}
                </div>
              </div>
              <div className="task-row-actions">
                {t.urls.length > 0 && (
                  <button
                    className="btn-open"
                    title={`打开 ${t.urls.length} 个关联网页`}
                    onClick={() => openUrls(t.urls)}
                  >
                    Go!
                  </button>
                )}
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={t.enabled}
                    onChange={() => void updateTask(t.id, { enabled: !t.enabled })}
                  />
                  启用
                </label>
                <button className="btn-ghost" onClick={() => setEditing({ task: t })}>
                  编辑
                </button>
                {confirmDeleteId === t.id ? (
                  <button
                    className="btn-danger"
                    onClick={() => {
                      void removeTask(t.id)
                      setConfirmDeleteId(null)
                    }}
                    onBlur={() => setConfirmDeleteId(null)}
                  >
                    确认删除
                  </button>
                ) : (
                  <button className="btn-ghost" onClick={() => setConfirmDeleteId(t.id)}>
                    删除
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="options-section">
        <header className="options-section-head">
          <h2>常用网页</h2>
          {editingSite === null && (
            <button className="btn-primary" onClick={() => setEditingSite({ site: null })}>
              添加网页
            </button>
          )}
        </header>
        {editingSite !== null ? (
          <SiteForm
            key={editingSite.site?.id ?? 'site-new'}
            initial={editingSite.site}
            onCancel={() => setEditingSite(null)}
            onSaved={() => setEditingSite(null)}
          />
        ) : !loaded ? (
          <p className="muted">加载中…</p>
        ) : sites.length === 0 ? (
          <p className="muted">
            还没有常用网页，点右上角“添加网页”把常去的网址收进来；侧栏会显示成带搜索和标签过滤的网格。
          </p>
        ) : (
          <ul className="task-rows">
            {sites.map((s, i) => (
              <li key={s.id} className="task-row">
                <div className="task-row-main">
                  <div className="task-row-name">{s.name}</div>
                  <div className="task-row-meta">
                    <span>{s.url}</span>
                    {s.tags.length > 0 && <span> · {s.tags.join('、')}</span>}
                  </div>
                </div>
                <div className="task-row-actions">
                  <button
                    className="btn-ghost"
                    title="上移"
                    disabled={i === 0}
                    onClick={() => void moveSite(s.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    className="btn-ghost"
                    title="下移"
                    disabled={i === sites.length - 1}
                    onClick={() => void moveSite(s.id, 1)}
                  >
                    ↓
                  </button>
                  <button className="btn-ghost" onClick={() => setEditingSite({ site: s })}>
                    编辑
                  </button>
                  {confirmDeleteSiteId === s.id ? (
                    <button
                      className="btn-danger"
                      onClick={() => {
                        void removeSite(s.id)
                        setConfirmDeleteSiteId(null)
                      }}
                      onBlur={() => setConfirmDeleteSiteId(null)}
                    >
                      确认删除
                    </button>
                  ) : (
                    <button className="btn-ghost" onClick={() => setConfirmDeleteSiteId(s.id)}>
                      删除
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="options-section">
        <header className="options-section-head">
          <h2>命令收藏</h2>
          {editingCommand === null && (
            <button className="btn-primary" onClick={() => setEditingCommand({ command: null })}>
              添加命令
            </button>
          )}
        </header>
        {editingCommand !== null ? (
          <CommandForm
            key={editingCommand.command?.id ?? 'command-new'}
            initial={editingCommand.command}
            onCancel={() => setEditingCommand(null)}
            onSaved={() => setEditingCommand(null)}
          />
        ) : !loaded ? (
          <p className="muted">加载中…</p>
        ) : commands.length === 0 ? (
          <p className="muted">
            还没有常用命令，点右上角“添加命令”把常敲的命令收进来；侧栏命令页签点卡片即复制。
          </p>
        ) : (
          <ul className="task-rows">
            {commands.map((c, i) => (
              <li key={c.id} className="task-row">
                <div className="task-row-main">
                  <div className="task-row-name">{c.name}</div>
                  <code className="command-row-cmd">{c.cmd}</code>
                  <div className="task-row-meta">
                    {c.tags.length > 0 && <span>{c.tags.join('、')}</span>}
                  </div>
                </div>
                <div className="task-row-actions">
                  <button
                    className="btn-ghost"
                    title="上移"
                    disabled={i === 0}
                    onClick={() => void moveCommand(c.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    className="btn-ghost"
                    title="下移"
                    disabled={i === commands.length - 1}
                    onClick={() => void moveCommand(c.id, 1)}
                  >
                    ↓
                  </button>
                  <button className="btn-ghost" onClick={() => setEditingCommand({ command: c })}>
                    编辑
                  </button>
                  {confirmDeleteCommandId === c.id ? (
                    <button
                      className="btn-danger"
                      onClick={() => {
                        void removeCommand(c.id)
                        setConfirmDeleteCommandId(null)
                      }}
                      onBlur={() => setConfirmDeleteCommandId(null)}
                    >
                      确认删除
                    </button>
                  ) : (
                    <button className="btn-ghost" onClick={() => setConfirmDeleteCommandId(c.id)}>
                      删除
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="options-section">
        <header className="options-section-head">
          <h2>便签</h2>
          {editingNote === null && (
            <button className="btn-primary" onClick={() => setEditingNote({ note: null })}>
              添加便签
            </button>
          )}
        </header>
        {editingNote !== null ? (
          <NoteForm
            key={editingNote.note?.id ?? 'note-new'}
            initial={editingNote.note}
            onCancel={() => setEditingNote(null)}
            onSaved={() => setEditingNote(null)}
          />
        ) : !loaded ? (
          <p className="muted">加载中…</p>
        ) : notes.length === 0 ? (
          <p className="muted">
            还没有便签，点右上角“添加便签”把随手记的文本收进来；侧栏便签页签点卡片即复制。
          </p>
        ) : (
          <ul className="task-rows">
            {notes.map((n, i) => (
              <li key={n.id} className="task-row">
                <div className="task-row-main">
                  <div className="task-row-name">{n.name}</div>
                  <div className="note-row-content">{n.content}</div>
                  <div className="task-row-meta">
                    {n.tags.length > 0 && <span>{n.tags.join('、')}</span>}
                  </div>
                </div>
                <div className="task-row-actions">
                  <button
                    className="btn-ghost"
                    title="上移"
                    disabled={i === 0}
                    onClick={() => void moveNote(n.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    className="btn-ghost"
                    title="下移"
                    disabled={i === notes.length - 1}
                    onClick={() => void moveNote(n.id, 1)}
                  >
                    ↓
                  </button>
                  <button className="btn-ghost" onClick={() => setEditingNote({ note: n })}>
                    编辑
                  </button>
                  {confirmDeleteNoteId === n.id ? (
                    <button
                      className="btn-danger"
                      onClick={() => {
                        void removeNote(n.id)
                        setConfirmDeleteNoteId(null)
                      }}
                      onBlur={() => setConfirmDeleteNoteId(null)}
                    >
                      确认删除
                    </button>
                  ) : (
                    <button className="btn-ghost" onClick={() => setConfirmDeleteNoteId(n.id)}>
                      删除
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="options-section">
        <header className="options-section-head">
          <h2>备份与分享</h2>
        </header>
        <p className="muted">
          把任务、常用网页、命令和便签导出成一个 JSON 文件，用来备份或发给别人导入；打卡记录只存本机，不进文件。
        </p>
        <div className="backup-actions">
          <button className="btn-primary" onClick={exportBackup} disabled={!loaded}>
            导出备份
          </button>
          <button
            className="btn-ghost"
            onClick={() => fileInputRef.current?.click()}
            disabled={!loaded}
          >
            导入备份
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={e => {
              const file = e.target.files?.[0]
              if (file) void onImportFileChosen(file)
            }}
          />
        </div>
        {importError !== '' && <p className="form-error">{importError}</p>}
        {pendingImport !== null && (
          <div className="import-panel">
            <p className="import-summary">
              <b>{importFileName}</b>
              {pendingImport.exportedAt !== undefined &&
                formatExportedAt(pendingImport.exportedAt) !== '' && (
                  <span className="dim"> · 导出于 {formatExportedAt(pendingImport.exportedAt)}</span>
                )}
              <br />
              包含 <b>{pendingImport.tasks.length} 个任务</b>、
              <b>{pendingImport.sites.length} 个常用网页</b>、
              <b>{pendingImport.commands.length} 条命令</b>、
              <b>{pendingImport.notes.length} 条便签</b>
            </p>
            <div className="mode-list">
              <label className={`mode ${importMode === 'replace' ? 'on' : ''}`}>
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                <span>
                  <span className="t">替换全部</span>
                  <span className="d">
                    任务、常用网页、命令和便签都以文件为准，浏览器里现有的全部清掉（打卡记录保留）。适合恢复自己的备份。
                  </span>
                </span>
              </label>
              <label className={`mode ${importMode === 'merge' ? 'on' : ''}`}>
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                <span>
                  <span className="t">合并追加</span>
                  <span className="d">
                    不动现有的任务、网页、命令和便签，只追加文件里多出来的。适合导入别人分享的配置。
                  </span>
                </span>
              </label>
            </div>
            {importMode === 'replace' && (
              <p className="warn">
                ⚠ 替换后现有任务、常用网页、命令、便签全部丢失，以文件为准；打卡记录保留（被换掉的任务除外）。
              </p>
            )}
            <div className="form-actions">
              <button className="btn-ghost" onClick={cancelImport}>
                取消
              </button>
              <button
                className={importMode === 'replace' ? 'btn-danger' : 'btn-primary'}
                onClick={() => void confirmImport()}
              >
                确认导入
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  )
}

interface FormState {
  name: string
  kind: 'daily' | 'weekly'
  weekdays: number[]
  times: string[]
  workdaysOnly: boolean
  urls: string[]
  notes: string
}

function emptyForm(): FormState {
  return {
    name: '',
    kind: 'daily',
    weekdays: [],
    times: ['09:00'],
    workdaysOnly: false,
    urls: [''],
    notes: '',
  }
}

function formFromTask(t: Task): FormState {
  return {
    name: t.name,
    kind: t.rule.kind,
    weekdays: t.rule.kind === 'weekly' ? [...(t.rule.weekdays ?? [])] : [],
    times: [...t.rule.times],
    workdaysOnly: t.rule.workdaysOnly ?? false,
    urls: t.urls.length > 0 ? [...t.urls] : [''],
    notes: t.notes ?? '',
  }
}

function TaskForm(props: { initial: Task | null; onCancel: () => void; onSaved: () => void }) {
  const addTask = useStore(s => s.addTask)
  const updateTask = useStore(s => s.updateTask)
  const [form, setForm] = useState<FormState>(() =>
    props.initial ? formFromTask(props.initial) : emptyForm(),
  )
  const [error, setError] = useState('')

  function set<K extends keyof FormState>(key: K, value: FormState[K]): void {
    setForm(f => ({ ...f, [key]: value }))
  }

  function toggleWeekday(iso: number): void {
    setForm(f => ({
      ...f,
      weekdays: f.weekdays.includes(iso)
        ? f.weekdays.filter(x => x !== iso)
        : [...f.weekdays, iso].sort((a, b) => a - b),
    }))
  }

  function setUrl(index: number, value: string): void {
    setForm(f => ({ ...f, urls: f.urls.map((u, i) => (i === index ? value : u)) }))
  }

  function setTime(index: number, value: string): void {
    setForm(f => ({ ...f, times: f.times.map((t, i) => (i === index ? value : t)) }))
  }

  function removeTime(index: number): void {
    setForm(f => ({ ...f, times: f.times.length > 1 ? f.times.filter((_, i) => i !== index) : [''] }))
  }

  async function submit(): Promise<void> {
    const name = form.name.trim()
    if (name === '') return setError('任务名称不能为空')
    const times = [...new Set(form.times.filter(t => /^\d{2}:\d{2}$/.test(t)))].sort()
    if (times.length === 0) return setError('请至少填写一个有效的到点时间')
    if (times.length < form.times.filter(t => t !== '').length)
      return setError('时间重复或无效，请检查时间列表')
    if (form.kind === 'weekly' && form.weekdays.length === 0) return setError('每周任务至少选一个星期几')
    const urls = form.urls.map(normalizeUrl).filter(u => u !== '')
    const notes = form.notes.trim()

    const input: TaskInput = {
      name,
      rule: {
        kind: form.kind,
        times,
        ...(form.kind === 'weekly' ? { weekdays: form.weekdays } : {}),
        ...(form.workdaysOnly ? { workdaysOnly: true } : {}),
      },
      urls,
      ...(notes !== '' ? { notes } : {}),
      enabled: props.initial?.enabled ?? true,
    }
    if (props.initial) await updateTask(props.initial.id, input)
    else await addTask(input)
    props.onSaved()
  }

  return (
    <form
      className="task-form"
      onSubmit={e => {
        e.preventDefault()
        void submit()
      }}
    >
      <label className="field">
        <span>任务名称</span>
        <input
          autoFocus
          value={form.name}
          placeholder="如：检查团队日清任务"
          onChange={e => set('name', e.target.value)}
        />
      </label>

      <fieldset className="field">
        <legend>周期</legend>
        <div className="inline">
          <label className="radio">
            <input
              type="radio"
              name="kind"
              checked={form.kind === 'daily'}
              onChange={() => set('kind', 'daily')}
            />
            每天
          </label>
          <label className="radio">
            <input
              type="radio"
              name="kind"
              checked={form.kind === 'weekly'}
              onChange={() => set('kind', 'weekly')}
            />
            每周
          </label>
          {form.kind === 'weekly' && (
            <div className="weekday-chips">
              {WEEKDAY_LABELS.map((label, i) => {
                const iso = i + 1
                const on = form.weekdays.includes(iso)
                return (
                  <button
                    type="button"
                    key={iso}
                    className={`chip ${on ? 'on' : ''}`}
                    onClick={() => toggleWeekday(iso)}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>到点时间（可多个，如 11:00、16:00、19:00 各提醒一轮）</legend>
        {form.times.map((t, i) => (
          <div className="url-row" key={i}>
            <input
              type="time"
              value={t}
              onChange={e => setTime(i, e.target.value)}
            />
            <button type="button" className="btn-ghost" onClick={() => removeTime(i)}>
              删除
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn-ghost"
          onClick={() => setForm(f => ({ ...f, times: [...f.times, ''] }))}
        >
          + 添加时间
        </button>
      </fieldset>

      <label className="field checkbox-field">
        <input
          type="checkbox"
          checked={form.workdaysOnly}
          onChange={e => set('workdaysOnly', e.target.checked)}
        />
        <span>仅工作日（跳过周末）</span>
      </label>

      <fieldset className="field">
        <legend>关联网页（可多个，"Go!" 一键全开）</legend>
        {form.urls.map((u, i) => (
          <div className="url-row" key={i}>
            <input
              value={u}
              placeholder="https://…"
              onChange={e => setUrl(i, e.target.value)}
            />
            <button
              type="button"
              className="btn-ghost"
              onClick={() =>
                setForm(f => ({ ...f, urls: f.urls.length > 1 ? f.urls.filter((_, j) => j !== i) : [''] }))
              }
            >
              删除
            </button>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => setForm(f => ({ ...f, urls: [...f.urls, ''] }))}>
          + 添加链接
        </button>
      </fieldset>
      <label className="field">
        <span>备注（markdown，可大段；今天视图点任务名可看/可改）</span>
        <textarea
          className="notes-input"
          rows={10}
          value={form.notes}
          placeholder={'## 检查要点\n- 各组日清是否提交\n- 有无阻塞项需要跟进'}
          onChange={e => set('notes', e.target.value)}
        />
      </label>

      {error !== '' && <p className="form-error">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn-ghost" onClick={props.onCancel}>
          取消
        </button>
        <button type="submit" className="btn-primary">
          保存
        </button>
      </div>
    </form>
  )
}

interface SiteFormState {
  name: string
  url: string
  tags: string
  incognito: boolean
}
function SiteForm(props: { initial: Site | null; onCancel: () => void; onSaved: () => void }) {
  const addSite = useStore(s => s.addSite)
  const updateSite = useStore(s => s.updateSite)
  const sites = useStore(s => s.sites)
  const [form, setForm] = useState<SiteFormState>(() =>
    props.initial
      ? {
          name: props.initial.name,
          url: props.initial.url,
          tags: props.initial.tags.join('、'),
          incognito: props.initial.incognito ?? false,
        }
      : { name: '', url: '', tags: '', incognito: false },
  )
  const [error, setError] = useState('')

  async function submit(): Promise<void> {
    const name = form.name.trim()
    if (name === '') return setError('名称不能为空')
    const url = normalizeUrl(form.url)
    if (url === '') return setError('网址不能为空')
    const input: SiteInput = { name, url, tags: parseTags(form.tags), incognito: form.incognito }
    if (props.initial) await updateSite(props.initial.id, input)
    else await addSite(input)
    props.onSaved()
  }

  return (
    <form
      className="task-form"
      onSubmit={e => {
        e.preventDefault()
        void submit()
      }}
    >
      <label className="field">
        <span>名称</span>
        <input
          autoFocus
          value={form.name}
          placeholder="如：运营后台"
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        />
      </label>

      <label className="field">
        <span>网址（没写 http(s):// 自动按 https:// 处理）</span>
        <input
          value={form.url}
          placeholder="admin.example.com"
          onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
        />
      </label>

      <label className="field">
        <span>标签（逗号、顿号或空格分隔，可多个；侧栏点标签过滤）</span>
        <input
          value={form.tags}
          list="site-tag-suggestions"
          placeholder="工作、文档"
          onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
        />
        <datalist id="site-tag-suggestions">
          {collectTags(sites)
            .filter(t => !props.initial?.tags.includes(t))
            .map(t => (
              <option key={t} value={t} />
            ))}
        </datalist>
      </label>

      <label className="field checkbox-field">
        <input
          type="checkbox"
          checked={form.incognito}
          onChange={e => setForm(f => ({ ...f, incognito: e.target.checked }))}
        />
        <span>无痕窗口打开（不留浏览记录）</span>
      </label>
      {form.incognito && (
        <p className="field-hint">
          点击按需复用：同页已开→聚焦；同站不同页→该无痕窗口里开新标签；否则新开窗口。
          卡片悬停另有「新窗」「新标签」快捷按钮。复用需扩展能看到无痕窗口：
          <button
            type="button"
            className="text-link"
            onClick={() => void chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })}
          >
            去开启「允许在无痕模式下启用」
          </button>
        </p>
      )}

      {error !== '' && <p className="form-error">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn-ghost" onClick={props.onCancel}>
          取消
        </button>
        <button type="submit" className="btn-primary">
          保存
        </button>
      </div>
    </form>
  )
}

interface CommandFormState {
  name: string
  cmd: string
  tags: string
}

function CommandForm(props: { initial: Command | null; onCancel: () => void; onSaved: () => void }) {
  const addCommand = useStore(s => s.addCommand)
  const updateCommand = useStore(s => s.updateCommand)
  const commands = useStore(s => s.commands)
  const [form, setForm] = useState<CommandFormState>(() =>
    props.initial
      ? { name: props.initial.name, cmd: props.initial.cmd, tags: props.initial.tags.join('、') }
      : { name: '', cmd: '', tags: '' },
  )
  const [error, setError] = useState('')

  async function submit(): Promise<void> {
    const name = form.name.trim()
    if (name === '') return setError('名称不能为空')
    const cmd = form.cmd.trim()
    if (cmd === '') return setError('命令不能为空')
    const input: CommandInput = { name, cmd, tags: parseTags(form.tags) }
    if (props.initial) await updateCommand(props.initial.id, input)
    else await addCommand(input)
    props.onSaved()
  }

  return (
    <form
      className="task-form"
      onSubmit={e => {
        e.preventDefault()
        void submit()
      }}
    >
      <label className="field">
        <span>名称</span>
        <input
          autoFocus
          value={form.name}
          placeholder="如：监控规则执行"
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        />
      </label>

      <label className="field">
        <span>命令（点侧栏卡片原样复制到剪贴板，可多行；占位内容复制后在终端里改）</span>
        <textarea
          className="command-input"
          rows={3}
          value={form.cmd}
          placeholder="watch com.example.Foo exec '{params}' -n 5 -x 3"
          onChange={e => setForm(f => ({ ...f, cmd: e.target.value }))}
        />
      </label>

      <label className="field">
        <span>标签（逗号、顿号或空格分隔，可多个；侧栏点标签过滤）</span>
        <input
          value={form.tags}
          list="command-tag-suggestions"
          placeholder="arthas、shell"
          onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
        />
        <datalist id="command-tag-suggestions">
          {collectTags(commands)
            .filter(t => !props.initial?.tags.includes(t))
            .map(t => (
              <option key={t} value={t} />
            ))}
        </datalist>
      </label>

      {error !== '' && <p className="form-error">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn-ghost" onClick={props.onCancel}>
          取消
        </button>
        <button type="submit" className="btn-primary">
          保存
        </button>
      </div>
    </form>
  )
}

interface NoteFormState {
  name: string
  content: string
  tags: string
}

function NoteForm(props: { initial: Note | null; onCancel: () => void; onSaved: () => void }) {
  const addNote = useStore(s => s.addNote)
  const updateNote = useStore(s => s.updateNote)
  const notes = useStore(s => s.notes)
  const [form, setForm] = useState<NoteFormState>(() =>
    props.initial
      ? { name: props.initial.name, content: props.initial.content, tags: props.initial.tags.join('、') }
      : { name: '', content: '', tags: '' },
  )
  const [error, setError] = useState('')

  async function submit(): Promise<void> {
    const name = form.name.trim()
    if (name === '') return setError('名称不能为空')
    const content = form.content.trim()
    if (content === '') return setError('内容不能为空')
    const input: NoteInput = { name, content, tags: parseTags(form.tags) }
    if (props.initial) await updateNote(props.initial.id, input)
    else await addNote(input)
    props.onSaved()
  }

  return (
    <form
      className="task-form"
      onSubmit={e => {
        e.preventDefault()
        void submit()
      }}
    >
      <label className="field">
        <span>名称</span>
        <input
          autoFocus
          value={form.name}
          placeholder="如：测试跳板机"
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        />
      </label>

      <label className="field">
        <span>内容（点侧栏卡片原样复制到剪贴板，可多行）</span>
        <textarea
          className="note-input"
          rows={4}
          value={form.content}
          placeholder={'ssh admin@10.2.3.4\n密码见密码库「跳板机」'}
          onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
        />
      </label>

      <label className="field">
        <span>标签（逗号、顿号或空格分隔，可多个；侧栏点标签过滤）</span>
        <input
          value={form.tags}
          list="note-tag-suggestions"
          placeholder="测试、服务器"
          onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
        />
        <datalist id="note-tag-suggestions">
          {collectTags(notes)
            .filter(t => !props.initial?.tags.includes(t))
            .map(t => (
              <option key={t} value={t} />
            ))}
        </datalist>
      </label>

      {error !== '' && <p className="form-error">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn-ghost" onClick={props.onCancel}>
          取消
        </button>
        <button type="submit" className="btn-primary">
          保存
        </button>
      </div>
    </form>
  )
}
