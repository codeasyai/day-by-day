import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useStore } from '../shared/store'
import { collectTags, filterSites, letterColor, tagColor } from '../shared/nav'
import { defaultCommands, filterCommands } from '../shared/commands'
import { defaultNotes, filterNotes } from '../shared/notes'
import { openUrlIncognito, type IncognitoOpenMode, type IncognitoOpenResult } from '../shared/tabs'
import type { Command, Note, Site } from '../shared/types'

/** favicon：读浏览器自带的图标数据（不上传、不请求外部服务）；取不到由 onError 退首字色块 */
function faviconUrl(url: string): string {
  return `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`
}

/** 无痕点击的非成功结果（blocked/failed 才落状态显示，focused/opened 清空） */
type IncognitoIssue = { site: string; result: Exclude<IncognitoOpenResult, 'focused' | 'opened'> }

/** 复制反馈共享 hook：clipboard 写入、「已复制」徽标 1.5s 自清、失败行内报错（网页/命令页签共用） */
function useCopyFeedback(failMsg: (name: string) => string) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const copiedTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(copiedTimer.current), [])

  async function copy(id: string, name: string, text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text)
      setErr('')
      setCopiedId(id)
      window.clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => setCopiedId(null), 1500)
      return true
    } catch {
      setErr(failMsg(name))
      return false
    }
  }
  return { copiedId, err, copy }
}

/** 复制小图标（悬停浮现的复制按钮内容） */
function CopyIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 3.5h-6a2 2 0 0 0-2 2v6" strokeLinecap="round" />
    </svg>
  )
}

/** 全新无痕窗口小图标（方框＋右上外指箭头） */
function WindowNewIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
      <rect x="2.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M7.5 8.5 13 3M9.5 3H13v3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** 本窗口新页签小图标（方框＋居中加号） */
function TabNewIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <path d="M8 5.5v5M5.5 8h5" strokeLinecap="round" />
    </svg>
  )
}

type NavTab = 'sites' | 'cmds' | 'notes'

/**
 * 侧栏导航区：常用网页 / 常用命令 / 便签并列页签（只浏览与点击，增删改在管理页）。
 * 三页签各自的搜索词/标签存放在本组件顶层——切换页签不丢失、互不干扰。
 */
export function NavSection() {
  const sites = useStore(s => s.sites)
  const commands = useStore(s => s.commands)
  const notes = useStore(s => s.notes)
  const [tab, setTab] = useState<NavTab>('sites')
  const [query, setQuery] = useState('') // 网页页签
  const [tag, setTag] = useState('') // '' = 全部
  const [cmdQuery, setCmdQuery] = useState('') // 命令页签
  const [cmdTag, setCmdTag] = useState('')
  const [noteQuery, setNoteQuery] = useState('') // 便签页签
  const [noteTag, setNoteTag] = useState('')
  // 无痕点击的非成功结果：failed＝打开失败（红色错误，不静默回退普通打开）；
  // blocked＝复用降级（未勾「允许在无痕模式下启用」，已退回新开，灰色提示附开启引导）
  const [incognitoIssue, setIncognitoIssue] = useState<IncognitoIssue | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  // 键盘直达：Ctrl+K（⌘K）或 / 聚焦当前页签搜索框；Esc 清空并失焦。
  // 两页签条件渲染只挂载活动页签，searchRef 天然指向当前页签的搜索框
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const el = searchRef.current
      if (e.key === 'Escape' && el !== null && document.activeElement === el) {
        e.preventDefault()
        if (tab === 'sites') setQuery('')
        else if (tab === 'cmds') setCmdQuery('')
        else setNoteQuery('')
        el.blur()
        return
      }
      // 回车（非输入法组词中）＝点击当前列表第一项：真实 el.click() 复用现有点击行为
      // （网页新开/无痕拦截、命令复制＋记使用），不复制逻辑；列表空态时 listRef 为空无动作
      if (
        e.key === 'Enter' &&
        !e.isComposing &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        document.activeElement === searchRef.current
      ) {
        e.preventDefault()
        listRef.current?.querySelector<HTMLElement>('a, button')?.click()
        return
      }
      // 文本框（备注、搜索框自身等）打字时斜杠照常输入，不劫持
      const t = e.target
      const typing =
        t instanceof HTMLElement &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing
      const ctrlK = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k'
      if (slash || ctrlK) {
        e.preventDefault() // 不拦下 Chrome 会把 Ctrl+K 抢去地址栏
        el?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [tab])

  // 列表在顶层算好传给页签：数量徽标（shown/total）要和页签同一行
  const siteTags = useMemo(() => collectTags(sites), [sites])
  // 被选标签可能已在管理页被删：渲染时回落“全部”，不另存状态
  const activeSiteTag = siteTags.includes(tag) ? tag : ''
  const sitesShown = filterSites(sites, query, activeSiteTag)

  const cmdTags = useMemo(() => collectTags(commands), [commands])
  const activeCmdTag = cmdTags.includes(cmdTag) ? cmdTag : ''
  // 命令页签默认只显最近使用的 5 个；搜索或选标签时显全部匹配（收藏顺序）
  const cmdFiltering = cmdQuery.trim() !== '' || activeCmdTag !== ''
  const cmdsShown = cmdFiltering
    ? filterCommands(commands, cmdQuery, activeCmdTag)
    : defaultCommands(commands)

  const noteTags = useMemo(() => collectTags(notes), [notes])
  const activeNoteTag = noteTags.includes(noteTag) ? noteTag : ''
  // 便签页签默认只显最近使用的 5 个；搜索或选标签时显全部匹配（收藏顺序）
  const noteFiltering = noteQuery.trim() !== '' || activeNoteTag !== ''
  const notesShown = noteFiltering
    ? filterNotes(notes, noteQuery, activeNoteTag)
    : defaultNotes(notes)

  const shown = tab === 'sites' ? sitesShown.length : tab === 'cmds' ? cmdsShown.length : notesShown.length
  const total = tab === 'sites' ? sites.length : tab === 'cmds' ? commands.length : notes.length

  return (
    <section className="nav-section">
      <div className="nav-head">
        <div className="nav-tabs" role="tablist" aria-label="导航页签">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sites'}
            className={`nav-tab ${tab === 'sites' ? 'on' : ''}`}
            onClick={() => setTab('sites')}
          >
            网页
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'cmds'}
            className={`nav-tab ${tab === 'cmds' ? 'on' : ''}`}
            onClick={() => setTab('cmds')}
          >
            命令
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'notes'}
            className={`nav-tab ${tab === 'notes' ? 'on' : ''}`}
            onClick={() => setTab('notes')}
          >
            便签
          </button>
        </div>
        {total > 0 && (
          <span className="nav-count">
            {shown}/{total}
          </span>
        )}
      </div>

      {tab === 'sites' ? (
        <SitesPane
          searchRef={searchRef}
          listRef={listRef}
          sites={sites}
          shown={sitesShown}
          tags={siteTags}
          activeTag={activeSiteTag}
          query={query}
          onQuery={setQuery}
          tag={tag}
          onTag={setTag}
          onIncognitoResult={setIncognitoIssue}
        />
      ) : tab === 'cmds' ? (
        <CommandsPane
          searchRef={searchRef}
          listRef={listRef}
          commands={commands}
          shown={cmdsShown}
          tags={cmdTags}
          activeTag={activeCmdTag}
          query={cmdQuery}
          onQuery={setCmdQuery}
          tag={cmdTag}
          onTag={setCmdTag}
        />
      ) : (
        <NotesPane
          searchRef={searchRef}
          listRef={listRef}
          notes={notes}
          shown={notesShown}
          tags={noteTags}
          activeTag={activeNoteTag}
          query={noteQuery}
          onQuery={setNoteQuery}
          tag={noteTag}
          onTag={setNoteTag}
        />
      )}
      {tab === 'sites' && incognitoIssue !== null && (
        incognitoIssue.result === 'blocked' ? (
          <p className="nav-hint">
            「{incognitoIssue.site}」已新开无痕窗口。想自动复用已打开的同站无痕窗口，需在扩展详情页勾选「允许在无痕模式下启用」
            <button
              type="button"
              className="nav-link"
              onClick={() =>
                void chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })
              }
            >
              去开启
            </button>
          </p>
        ) : (
          <p className="nav-err">「{incognitoIssue.site}」无痕窗口打开失败，无痕模式可能被浏览器禁用</p>
        )
      )}
    </section>
  )
}

/** 标签 chip 条：“全部”＋去重标签单选过滤（网页/命令两页签共用） */
function TagChips({
  tags,
  active,
  onSelect,
}: {
  tags: string[]
  active: string
  onSelect: (tag: string) => void
}) {
  if (tags.length === 0) return null
  return (
    <div className="nav-chips">
      <button
        type="button"
        className={`nav-chip ${active === '' ? 'on' : ''}`}
        onClick={() => onSelect('')}
      >
        全部
      </button>
      {tags.map(t => (
        <button
          key={t}
          type="button"
          className={`nav-chip ${active === t ? 'on' : ''}`}
          onClick={() => onSelect(t)}
        >
          {t}
        </button>
      ))}
    </div>
  )
}

interface PaneProps {
  searchRef: RefObject<HTMLInputElement>
  listRef: RefObject<HTMLUListElement>
  tags: string[]
  activeTag: string
  query: string
  onQuery: (q: string) => void
  tag: string
  onTag: (t: string) => void
}

/** 网页页签：搜索＋单选标签过滤＋图标网格 */
function SitesPane(
  props: PaneProps & {
    sites: Site[]
    shown: Site[]
    onIncognitoResult: (issue: IncognitoIssue | null) => void
  },
) {
  const { copiedId, err: copyErr, copy } = useCopyFeedback(name => `「${name}」网址复制失败`)
  if (props.sites.length === 0) {
    return (
      <p className="nav-empty">
        还没有常用网页，去
        <button className="nav-link" onClick={() => chrome.runtime.openOptionsPage()}>
          管理页
        </button>
        添加
      </p>
    )
  }
  return (
    <>
      <input
        ref={props.searchRef}
        className="nav-search"
        type="search"
        placeholder="搜索网页…"
        value={props.query}
        onChange={e => props.onQuery(e.target.value)}
      />
      <TagChips tags={props.tags} active={props.activeTag} onSelect={props.onTag} />
      {props.shown.length === 0 ? (
        <p className="nav-empty">没有匹配的网页</p>
      ) : (
        <ul
          ref={props.listRef}
          className="nav-grid"
        >
          {props.shown.map(s => (
            <NavCard
              key={s.id}
              site={s}
              copied={copiedId === s.id}
              onCopy={text => void copy(s.id, s.name, text)}
              onIncognitoResult={props.onIncognitoResult}
            />
          ))}
        </ul>
      )}
      {copyErr !== '' && <p className="nav-err">{copyErr}</p>}
    </>
  )
}

/** 命令页签：搜索＋单选标签过滤＋命令卡片；默认（无搜索词且未选标签）只显最近 5 个 */
function CommandsPane(props: PaneProps & { commands: Command[]; shown: Command[] }) {
  const touchCommand = useStore(s => s.touchCommand)
  const { copiedId, err: copyErr, copy: copyText } = useCopyFeedback(
    name => `「${name}」复制失败，请打开卡片悬停全文手动复制`,
  )

  async function copy(command: Command, text: string): Promise<void> {
    const ok = await copyText(command.id, command.name, text)
    if (ok) await touchCommand(command.id) // 复制即使用：记录 lastUsedAt，「最近使用」据此现算
  }

  if (props.commands.length === 0) {
    return (
      <p className="nav-empty">
        还没有常用命令，去
        <button className="nav-link" onClick={() => chrome.runtime.openOptionsPage()}>
          管理页
        </button>
        添加
      </p>
    )
  }
  return (
    <>
      <input
        ref={props.searchRef}
        className="nav-search"
        type="search"
        placeholder="搜索命令（名称/内容/标签）…"
        value={props.query}
        onChange={e => props.onQuery(e.target.value)}
      />
      <TagChips tags={props.tags} active={props.activeTag} onSelect={props.onTag} />
      {props.shown.length === 0 ? (
        <p className="nav-empty">没有匹配的命令</p>
      ) : (
        <ul
          ref={props.listRef}
          className="cmd-list"
        >
          {props.shown.map(c => (
            <CommandCard
              key={c.id}
              command={c}
              copied={copiedId === c.id}
              onCopy={(cmd, text) => void copy(cmd, text)}
            />
          ))}
        </ul>
      )}
      {copyErr !== '' && <p className="nav-err">{copyErr}</p>}
    </>
  )
}

/** 卡片标题行居右的标签徽标（淡色底＋同色深字，确定性取色见 nav.tagColor）；无标签不渲染 */
function TagBadges({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null
  return (
    <span className="tag-badges">
      {tags.map(t => {
        const c = tagColor(t)
        return (
          <span key={t} className="tag-badge" style={{ background: c.bg, color: c.fg }}>
            {t}
          </span>
        )
      })}
    </span>
  )
}

/** 命令卡片：名称＋完整命令（等宽多行，可拖选，见 CSS user-select）；
 * 点击复制整条，拖选后松开只复制选中部分（选中复制同样记使用）。 */
function CommandCard({
  command,
  copied,
  onCopy,
}: {
  command: Command
  copied: boolean
  onCopy: (command: Command, text: string) => void
}) {
  return (
    <li>
      <button
        type="button"
        className={`cmd-card ${copied ? 'copied' : ''}`}
        onClick={() => {
          // 拖选文本后松开：只复制选中的部分；未拖选（普通点击）复制整条。
          // mousedown 落在卡片外会先塌缩旧选区，click 到这里时选区必是本次拖选的。
          const selected = window.getSelection()?.toString() ?? ''
          onCopy(command, selected === '' ? command.cmd : selected)
        }}
      >
        <span className="cmd-head">
          <span className="cmd-name">{command.name}</span>
          <TagBadges tags={command.tags} />
          {copied && <span className="cmd-copied">已复制</span>}
        </span>
        <code className="cmd-preview">{command.cmd}</code>
      </button>
    </li>
  )
}

/** 便签页签：搜索＋单选标签过滤＋便签卡片；默认（无搜索词且未选标签）只显最近 5 个 */
function NotesPane(props: PaneProps & { notes: Note[]; shown: Note[] }) {
  const touchNote = useStore(s => s.touchNote)
  const { copiedId, err: copyErr, copy: copyText } = useCopyFeedback(
    name => `「${name}」复制失败，请打开卡片手动拖选复制`,
  )

  async function copy(note: Note, text: string): Promise<void> {
    const ok = await copyText(note.id, note.name, text)
    if (ok) await touchNote(note.id) // 复制即使用：记录 lastUsedAt，「最近使用」据此现算
  }

  if (props.notes.length === 0) {
    return (
      <p className="nav-empty">
        还没有便签，去
        <button className="nav-link" onClick={() => chrome.runtime.openOptionsPage()}>
          管理页
        </button>
        添加
      </p>
    )
  }
  return (
    <>
      <input
        ref={props.searchRef}
        className="nav-search"
        type="search"
        placeholder="搜索便签（名称/内容/标签）…"
        value={props.query}
        onChange={e => props.onQuery(e.target.value)}
      />
      <TagChips tags={props.tags} active={props.activeTag} onSelect={props.onTag} />
      {props.shown.length === 0 ? (
        <p className="nav-empty">没有匹配的便签</p>
      ) : (
        <ul
          ref={props.listRef}
          className="note-list"
        >
          {props.shown.map(n => (
            <NoteCard
              key={n.id}
              note={n}
              copied={copiedId === n.id}
              onCopy={(note, text) => void copy(note, text)}
            />
          ))}
        </ul>
      )}
      {copyErr !== '' && <p className="nav-err">{copyErr}</p>}
    </>
  )
}

/** 便签卡片：名称＋完整正文（普通字体多行，可拖选，见 CSS user-select）；
 * 点击复制全文，拖选后松开只复制选中部分（选中复制同样记使用）。 */
function NoteCard({
  note,
  copied,
  onCopy,
}: {
  note: Note
  copied: boolean
  onCopy: (note: Note, text: string) => void
}) {
  return (
    <li>
      <button
        type="button"
        className={`note-card ${copied ? 'copied' : ''}`}
        onClick={() => {
          // 拖选文本后松开：只复制选中的部分；未拖选（普通点击）复制全文。
          // mousedown 落在卡片外会先塌缩旧选区，click 到这里时选区必是本次拖选的。
          const selected = window.getSelection()?.toString() ?? ''
          onCopy(note, selected === '' ? note.content : selected)
        }}
      >
        <span className="cmd-head">
          <span className="cmd-name">{note.name}</span>
          <TagBadges tags={note.tags} />
          {copied && <span className="cmd-copied">已复制</span>}
        </span>
        <span className="note-preview">{note.content}</span>
      </button>
    </li>
  )
}

/** 网格卡片：favicon（无图标退首字色块）＋名称＋悬停复制按钮。
 * 普通条目：a 标签新页打开，中键/Ctrl 多开免费获得。
 * 无痕条目（site.incognito）：保留 a 标签（键盘/语义），拦截左键与中键新开无痕窗口、右上角角标；
 * 打开失败置导航区错误行，不静默回退普通打开（把访问记进历史）。
 * 复制按钮是 a 的兄弟节点（a 内不可嵌交互元素），绝对定位左上角、悬停浮现；点击只复制不打开。 */
function NavCard({
  site,
  copied,
  onCopy,
  onIncognitoResult,
}: {
  site: Site
  copied: boolean
  onCopy: (text: string) => void
  onIncognitoResult: (issue: IncognitoIssue | null) => void
}) {
  const [imgOk, setImgOk] = useState(true)
  const openIncognito = (mode: IncognitoOpenMode = 'smart') => {
    void openUrlIncognito(site.url, mode).then(result => {
      onIncognitoResult(result === 'focused' || result === 'opened' ? null : { site: site.name, result })
    })
  }
  const body = (
    <>
      {site.incognito && <span className="nav-badge">无痕</span>}
      <span
        className="nav-icon"
        style={imgOk ? undefined : { background: letterColor(site.name) }}
      >
        {imgOk ? (
          <img src={faviconUrl(site.url)} alt="" onError={() => setImgOk(false)} />
        ) : (
          site.name.trim().charAt(0).toUpperCase()
        )}
      </span>
      <span className="nav-name">{site.name}</span>
    </>
  )
  const card =
    site.incognito ? (
      <a
        className="nav-card"
        href={site.url}
        title={`${site.url}（点击按需复用：同页聚焦/同站不同页开新标签/否则新开无痕窗口）`}
        onClick={e => {
          e.preventDefault()
          openIncognito()
        }}
        onAuxClick={e => {
          if (e.button !== 1) return
          e.preventDefault()
          openIncognito()
        }}
      >
        {body}
      </a>
    ) : (
      <a className="nav-card" href={site.url} target="_blank" rel="noreferrer" title={site.url}>
        {body}
      </a>
    )
  return (
    <li className="nav-item">
      {card}
      {/* 复制按钮是 a 的兄弟节点：点击只复制，绝不触发打开（事件也不冒泡进 a） */}
      <button
        type="button"
        className="nav-copy"
        title="复制网址"
        aria-label={`复制「${site.name}」的网址`}
        onClick={e => {
          e.preventDefault()
          e.stopPropagation()
          onCopy(site.url)
        }}
      >
        <CopyIcon />
      </button>
      {/* 无痕卡片悬停快捷按钮（与复制图标同排左上角）：跳过智能匹配，直接指定打开方式 */}
      {site.incognito && (
        <>
          <button
            type="button"
            className="nav-mini nav-mini-win"
            title="全新无痕窗口打开"
            aria-label={`全新无痕窗口打开「${site.name}」`}
            onClick={e => {
              e.preventDefault()
              e.stopPropagation()
              openIncognito('new-window')
            }}
          >
            <WindowNewIcon />
          </button>
          <button
            type="button"
            className="nav-mini nav-mini-tab"
            title="本窗口新页签打开：同站无痕窗口里开新标签（没有则新开窗口）"
            aria-label={`在已开的同站无痕窗口里新开页签「${site.name}」`}
            onClick={e => {
              e.preventDefault()
              e.stopPropagation()
              openIncognito('tab-in-window')
            }}
          >
            <TabNewIcon />
          </button>
        </>
      )}
      {copied && <span className="nav-copied">已复制</span>}
    </li>
  )
}
