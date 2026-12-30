import { createElement as h, useEffect, useMemo, useRef, useState } from 'react'
import { caption as l } from './native-folders.js'
import { reviewSources, scanWeek, decisionKey, swipeChoice } from './native-review.js'
import { entryLimit, loadLibrary, oneLine, splitProfile, originOf, keepMemory, splitInstructions, instructionsOf, historyMatch } from './native-library.js'
import { ChiefPanel, useChiefId } from './native-chief.js'
import { Switch, SelectMenu } from './ui/controls.js'
import { RefreshIcon, PlusIcon, MemoryIcon, CloseIcon, PencilIcon, ClockIcon, CalendarIcon, FileIcon, ChevronDownIcon, SearchIcon } from './icons.js'

const button = (text, onClick, props, icon) => h('button', { type: 'button', className: 'bt-board-btn', onClick, ...props }, icon && h(icon), text)
const primary = 'bt-board-btn bt-mem-primary'
const team = () => l('全体共享', 'Shared')
const owner = roster => roster.mainBotIds?.[0] ?? roster.mainBotId ?? roster.bots[0]?.id
const scopeLabel = source => source.scope === 'team' ? team() : (source.scope === 'group' ? l('群聊', 'Group') : 'Bot') + ' · ' + source.name
const scopeKey = s => s.scope === 'team' ? 'team' : s.scope + ':' + (s.owner ?? s.id)
const options = scopes => scopes.map(s => ({ value: scopeKey(s), label: scopeLabel(s) }))

function Editor({ initial = '', cancel, save, busy, title, children }) {
  const [text, setText] = useState(initial)
  const line = oneLine(text)
  const long = line.length > entryLimit
  return h('form', { className: 'bt-mem-editor bt-board-box', onSubmit: e => { e.preventDefault(); if (line && !busy && !long) save(line) } },
    h('strong', null, title ?? l('编辑后保留', 'Edit and keep')), children,
    h('textarea', { autoFocus: true, value: text, rows: 6, disabled: busy, onChange: e => setText(e.target.value),
      placeholder: l('写下一条需要记住的偏好或规则', 'Add a preference or rule'), 'aria-label': l('记忆内容', 'Memory text') }),
    h('footer', null, h('small', { role: long ? 'alert' : undefined },
      (long ? l('内容过长，可用「导入 Markdown」分卡。', 'Use Markdown import to split long text. ') : '') + line.length + ' / ' + entryLimit),
    button(l('取消', 'Cancel'), cancel, { disabled: busy }),
    h('button', { type: 'submit', className: primary, disabled: busy || !line || long }, l('保存', 'Save'))))
}

function ImportProfile({ target, picker, close, actions, refresh, locked, duration }) {
  const [text, write] = useState('')
  const [cards, preview] = useState(null)
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const [saved, count] = useState(0)
  const disabled = busy || locked
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const selected = cards?.filter(c => c.checked) ?? []
  const update = (i, patch) => preview(rows => rows.map((c, j) => i === j ? { ...c, ...patch } : c))
  const load = async event => {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    wait(true); report('')
    try {
      if (file.size > 1024 * 1024) throw new Error(l('请选择 1 MiB 以内的 Markdown。', 'Choose a Markdown file up to 1 MiB.'))
      write(await file.text())
    } catch (e) { report(e.message) } finally { wait(false) }
  }
  const save = async () => {
    if (disabled || !selected.length) return
    const done = new Set()
    wait(true); report('')
    try {
      const { entries } = await actions.memoryView(target.id)
      const known = new Set()
      for (const c of selected) {
        if (!mounted.current) break
        const line = oneLine(c.text)
        if (!known.has(line)) {
          if (await keepMemory(actions, target, entries, line, duration, 'import')) count(n => n + 1)
          known.add(line)
        }
        done.add(c)
      }
    } catch (e) { report(e.message) } finally {
      preview(rows => rows.filter(c => !done.has(c)))
      wait(false)
      if (done.size) refresh()
    }
  }
  return h('section', { className: 'bt-board-box bt-mem-editor' },
    h('div', { className: 'bt-board-line bt-mem-tools' }, h('strong', null, l('导入 Markdown', 'Import Markdown')),
      button(l('关闭', 'Close'), close, { disabled: busy })),
    !cards ? [h('fieldset', { key: 'destination', disabled: busy }, picker), h('small', { key: 'note' }, l('选择文件或粘贴正文。按标题与段落拆分，每张最多 300 字。只保存你勾选的内容。', 'Choose a file or paste text. Preview sections of up to 300 characters and select which to keep.')),
      h('input', { key: 'file', type: 'file', accept: '.md,.markdown,text/markdown', disabled, onChange: load }),
      h('textarea', { key: 'text', value: text, rows: 8, disabled, maxLength: 1048576, placeholder: l('粘贴 Markdown 正文', 'Paste Markdown'), onChange: e => write(e.target.value) }),
      h('footer', { key: 'actions' }, target.instructions && button(l('使用此 Bot 的说明', 'Use Bot instructions'), () => write(target.instructions), { disabled: disabled || !!text }),
        button(l('预览分卡', 'Preview'), () => {
          const parts = splitProfile(text)
          if (!parts.length) return report(l('没有可导入的正文', 'No content found'))
          report(''); preview(parts.map(value => ({ text: value, checked: false })))
        }, { disabled: disabled || !text.trim(), className: primary }))]
      : h('div', { className: 'bt-import-preview' },
        h('div', { className: 'bt-board-line bt-mem-tools' },
          h('strong', null, scopeLabel(target)), h('small', null, l('已新增 ', 'Added ') + saved + l(' 条 · 自动跳过重复内容', ' · Duplicates skipped'))),
        cards.length ? h('div', { className: 'bt-import-list' }, cards.map((c, i) =>
          h('label', { key: i }, h('input', { type: 'checkbox', checked: c.checked, disabled, onChange: e => update(i, { checked: e.target.checked }) }),
            h('textarea', { value: c.text, rows: 4, disabled, maxLength: entryLimit, onChange: e => update(i, { text: e.target.value }), 'aria-label': l('卡片 ', 'Card ') + (i + 1) }))))
          : h('p', null, l('已处理所有卡片', 'All cards processed')),
        h('footer', null,
          button(l('返回正文', 'Back to text'), () => { preview(null); report(''); count(0) }, { disabled }),
          cards.length > 0 && button(selected.length === cards.length ? l('清空选择', 'Clear') : l('全选', 'Select all'),
            () => preview(cards.map(c => ({ ...c, checked: selected.length !== cards.length }))), { disabled }),
          cards.length > 0 && button(l('保存所选', 'Save selected') + ' · ' + selected.length, save,
            { disabled: disabled || !selected.length || selected.some(c => !oneLine(c.text)), className: primary }))),
    error && h('div', { role: 'alert' }, error))
}

const originLabel = source => ({
  auto: l('自动整理', 'Auto review'), tool: l('Bot 写入', 'Bot tool'), weekly: l('每周回顾', 'Weekly review'),
  manual: l('手动新增', 'Manual'), import: l('Markdown 导入', 'Markdown import'),
  chat: l('会话记录', 'Conversation'), panel: l('记忆面板', 'Memory panel'), unknown: l('来源未记录', 'Unknown source'),
})[originOf(source)]

function WriteHistory({ row, actions }) {
  const [state, set] = useState({})
  const lookup = async () => {
    set({ ...state, busy: true, error: false })
    try {
      const { rows, more } = await actions.memoryHistory(row.owner, state.before)
      const found = historyMatch(rows, row)
      const end = !more || more === state.before || rows.some(item => item.scope === row.scope && item.entryId === row.id)
      set({ found, end, before: more })
    } catch { set({ ...state, error: true }) }
  }
  const record = state.found
  if (record) {
    const who = record.userWrite ? l('记忆面板', 'Memory panel') : [record.by, record.auto ? l('自动整理', 'Auto review') : l('Bot 操作', 'Bot action')].filter(Boolean).join(' · ')
    return h('small', null, (record.op === 'add' ? l('首次写入', 'Added') : l('最近更新', 'Updated')) + ' · ' + who + ' · ' + new Date(record.time).toLocaleString())
  }
  if (state.end) return h('small', null, l('未找到匹配的写入记录', 'No matching log entry'))
  return button(state.error ? l('重试查询', 'Retry') : state.before ? l('查更早的记录', 'Check older logs') : l('查写入记录', 'Check write log'), lookup, { disabled: state.busy })
}

function Instructions({ env, roster }) {
  const [id, select] = useState(owner(roster))
  const bot = roster.bots.find(item => item.id === id)
  return h('div', { className: 'bt-mem-page' },
    h('div', { className: 'bt-board-line bt-mem-tools' }, h('strong', null, l('Bot 档案', 'Bot profile')),
      h(SelectMenu, { value: id, label: l('选择 Bot', 'Choose Bot'), onChange: select, options: roster.bots.map(b => ({ value: b.id, label: b.name })) })),
    bot ? h(InstructionForm, { key: id, env, bot, locked: roster.readOnly }) : l('请选择 Bot', 'Select a Bot'))
}

function InstructionForm({ env, bot, locked }) {
  const [base, reset] = useState(bot.instructions ?? '')
  const [role, setRole] = useState(() => splitInstructions(base)[0])
  const [rules, setRules] = useState(() => splitInstructions(base)[1])
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const next = instructionsOf(role, rules)
  const save = async () => {
    const snapshot = env.roster.getSnapshot()
    const current = snapshot.bots.find(item => item.id === bot.id)
    if (snapshot.readOnly || !current || (current.instructions ?? '') !== base) return fail(l('说明已在别处修改或当前只读，请重新打开档案。', 'Read-only or instructions changed. Reopen the profile.'))
    wait(true); fail('')
    try {
      await env.actions.updateBot(bot.id, { instructions: next })
      reset(next)
    } catch (e) { fail(e.message) } finally { wait(false) }
  }
  return h('section', { className: 'bt-board-box bt-mem-editor bt-mem-profile' },
    bot.jobId && h('small', null, bot.jobMode === 'inherit' ? l('仅继承岗位，下面的个人说明暂不生效。', 'Role only. Personal notes are inactive.') : l('在编辑 Bot 中查看生效的岗位与个人说明。', 'See effective instructions in Edit Bot.')),
    h('small', null, l('两部分共同构成此 Bot 的说明。旧说明原样显示在角色栏，保存不会修改工作区文件。', 'Both sections form the Bot instructions. Existing text starts in Role. No workspace files are changed.')),
    h('label', null, l('角色与风格', 'Role and voice') + '  ·  SOUL.md',
      h('textarea', { value: role, disabled: locked || busy, rows: 7, onChange: e => setRole(e.target.value), placeholder: l('你是谁，负责什么，怎么和我沟通？', 'Purpose, responsibilities and tone') })),
    h('label', null, l('工作规则', 'Work rules') + '  ·  AGENTS.md',
      h('textarea', { value: rules, disabled: locked || busy, rows: 7, onChange: e => setRules(e.target.value), placeholder: l('执行步骤、权限边界和需要我确认的操作', 'Workflow, boundaries and approvals') })),
    error && h('div', { role: 'alert' }, error),
    h('footer', null, h('small', null, next === base ? l('已同步', 'Saved') : l('尚未保存', 'Unsaved')),
      button(l('保存档案', 'Save profile'), save, { disabled: locked || busy || next === base, className: primary })))
}

export function MemoryHub({ env, roster, revision, initial }) {
  const [page, go] = useState(initial)
  const chiefId = useChiefId(env, roster)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const toggle = async memoryReview => {
    wait(true); fail('')
    try { await env.actions.setPrefs({ memoryReview }) }
    catch (e) { fail(e.message) } finally { wait(false) }
  }
  const tabs = [['long', MemoryIcon, l('长期记忆', 'Long-term')], ['short', ClockIcon, l('短期记忆', 'Short-term')],
    ['review', CalendarIcon, l('每周回顾', 'Weekly review')], ['profile', FileIcon, l('Bot 档案', 'Bot profiles')]]
  return h('div', { className: 'bt-mem-hub' },
    h('div', { className: 'bt-mem-bar' },
      h('div', { className: 'bt-mem-tabs' }, tabs.map(([key, Icon, text]) =>
        h('button', { type: 'button', key, 'data-tab': key, 'aria-pressed': page === key, onClick: () => go(key) }, h(Icon), text))),
      !chiefId && roster.memoryReviewAvailable && h('div', { className: 'bt-mem-mode', title: l('对话结束后自动提取短期记忆。关闭后 Bot 仍可调用记忆工具。', 'After-turn review is separate from Bot memory tools.') },
        l('对话后自动整理', 'Auto review'), h(Switch, { label: l('对话后自动整理', 'Auto review'), on: roster.memoryReview === true, disabled: busy || roster.readOnly, onChange: toggle }))),
    error && h('div', { role: 'alert' }, error),
    !roster.ready ? '…' : page === 'profile' ? h(Instructions, { env, roster })
      : page === 'review' ? (chiefId ? h(ChiefPanel, { env, roster, weekly: true, SwipeCard, key: revision }) : h(Weekly, { env, roster }))
        : h(Memories, { key: page, roster, actions: env.actions, revision, duration: page }))
}

function Memories({ roster, actions, revision, duration }) {
  const short = duration === 'short'
  const [filter, select] = useState('all')
  const [destination, setDestination] = useState('')
  const [library, show] = useState(null)
  const [error, fail] = useState('')
  const [editing, edit] = useState(null)
  const [deleting, remove] = useState(null)
  const [busy, wait] = useState(false)
  const [query, search] = useState('')
  const [version, retry] = useState(0)
  const [limit, more] = useState(30)
  const refresh = () => retry(v => v + 1)
  const targets = [...roster.bots.map(({ id, name, instructions }) => ({ id, name, instructions, scope: 'own' })),
    ...roster.rooms.map(({ id, name }) => ({ id, name, scope: 'group' }))]
  const scopes = owner(roster) ? [{ id: owner(roster), name: team(), scope: 'team' }, ...targets] : targets
  const target = scopes.find(s => scopeKey(s) === destination)
  const key = JSON.stringify(targets.map(({ id, name, scope }) => ({ id, name, scope })))
  useEffect(() => {
    if (!roster.ready) return
    const controller = new AbortController()
    loadLibrary(JSON.parse(key), actions.memoryView, controller.signal).then(result => {
      if (!controller.signal.aborted) show(result)
    })
    return () => controller.abort()
  }, [key, actions, roster.ready, revision, version])
  const start = mode => {
    setDestination(filter === 'all' ? scopeKey(targets.find(s => s.id === owner(roster)) ?? targets[0]) : filter)
    remove(null); edit(mode); fail('')
  }
  const change = async task => {
    wait(true); fail('')
    try { await task(); edit(null); remove(null); refresh() }
    catch (e) { fail(e.message) } finally { wait(false) }
  }
  const { visible, counts } = useMemo(() => {
    const counts = new Map()
    const q = query.trim().toLowerCase()
    const visible = (library?.rows ?? []).filter(row => {
      if (!!row.until !== short || ![row.text, row.topic, row.source, originLabel(row.source), scopeLabel(row)].join(' ').toLowerCase().includes(q)) return false
      const id = scopeKey(row)
      for (const k of ['all', id]) counts.set(k, (counts.get(k) ?? 0) + 1)
      return filter === 'all' || id === filter
    })
    return { visible, counts }
  }, [library, short, query, filter])
  const disabled = roster.readOnly || busy
  const picker = h('label', { className: 'bt-mem-destination', key: 'scope' }, l('保存到', 'Save to'),
    h(SelectMenu, { label: l('保存到', 'Save to'), value: destination, disabled, onChange: setDestination, options: options(scopes) }))
  const heading = short ? l('短期记忆', 'Short-term memory') : l('长期记忆', 'Long-term memory')
  const choose = id => { select(id); more(30); remove(null); fail('') }
  const sources = [{ value: 'all', label: l('全部范围', 'All scopes') }, ...options(scopes)]
  return h('div', { className: 'bt-mem-page' },
    h('div', { className: 'bt-board-line bt-mem-tools' },
      h('div', { className: 'bt-mem-heading' }, h('strong', null, heading), library && h('span', null, visible.length)),
      !editing && h('div', { className: 'bt-mem-scopes' },
        button(l('导入 Markdown', 'Import Markdown'), () => start('import'), { disabled: disabled || !targets.length }, FileIcon),
        button(l('新增记忆', 'Add memory'), () => start('new'), { disabled: disabled || !targets.length, className: primary }, PlusIcon))),
    h('small', { className: 'bt-mem-caption' }, short
      ? l('自动整理和 Bot 工具新增的记忆最多保留 7 天。期间可供对话使用，到期后不再自动引用。', 'Automatic and Bot tool additions are available for up to 7 days. Keep an entry to make it permanent.')
      : l('长期记忆没有到期日。这里保留了升级前的记录，旧记录可能来自自动整理或 Bot 工具。', 'No expiry. Earlier records can include automatic reviews and Bot tool writes.')),
    library?.failed.length > 0 && h('div', { role: 'alert' }, l('未能读取部分记忆 · ', 'Could not load · ') + library.failed.join('、'), button(l('重试', 'Retry'), refresh)),
    error && h('div', { role: 'alert' }, error),
    editing && !target && typeof editing === 'string' && button(l('目标已变更，返回', 'Target changed, back'), () => edit(null)),
    editing === 'import' && target && h(ImportProfile, { picker, target, actions, refresh, duration, locked: disabled, close: () => edit(null) }),
    editing === 'new' && target && h(Editor, { title: l('新增', 'New ') + heading, cancel: () => edit(null), busy: disabled,
      save: text => change(async () => {
        const { entries } = await actions.memoryView(target.id)
        if (!await keepMemory(actions, target, entries, text, duration, 'manual')) throw new Error(l('该范围已有相同记忆。', 'Already saved in this scope.'))
      }) }, picker),
    editing?.key && h(Editor, { key: editing.key, title: l('编辑记忆 · ', 'Edit · ') + scopeLabel(editing), initial: editing.text, cancel: () => edit(null), busy: disabled,
      save: text => change(() => actions.memoryEdit(editing.owner, editing, text, undefined, 'manual')) }),
    !editing && h('div', { className: 'bt-mem-layout' },
      h('div', { className: 'bt-mem-index' },
        h('div', { className: 'bt-mem-search' }, h(SearchIcon), h('input', { type: 'search', placeholder: l('搜索记忆或来源', 'Find memory or origin'), value: query, onChange: e => { search(e.target.value); more(30) } })),
        h('div', { className: 'bt-mem-narrow' }, h(SelectMenu, { value: filter, label: l('记忆范围', 'Scope'), onChange: choose, options: sources })),
        h('div', { className: 'bt-mem-owners' }, sources.map(({ value, label }) =>
          h('button', { type: 'button', key: value, title: label, 'aria-pressed': value === filter, onClick: () => choose(value) },
            h('span', null, label), h('small', null, counts.get(value) ?? 0))))),
      h('div', { className: 'bt-mem-notes' },
        !library ? h('small', null, l('正在读取…', 'Loading…')) : !visible.length && h('div', { className: 'bt-mem-empty' },
          h(short ? ClockIcon : MemoryIcon), query || filter !== 'all' ? l('没有匹配的记忆', 'No matches') : short ? l('暂无有效的短期记忆', 'No active short-term memories') : l('从短期记忆或每周回顾中保留一条记忆。', 'Keep a short-term entry or review your week.')),
        visible.slice(0, limit).map(row => h('details', { key: row.key, className: 'bt-mem-note' },
          h('summary', null,
            h('span', { className: 'bt-mem-meta' }, h('b', null, scopeLabel(row)), h('span', null, originLabel(row.source)),
              row.pinned && h('span', null, l('置顶', 'Pinned')), row.topic && h('span', null, row.topic),
              h('time', null, short ? l('有效至 ', 'Through ') + row.until : row.added), h(ChevronDownIcon)),
            h('span', { className: 'bt-mem-text' }, row.text)),
          h('div', { className: 'bt-mem-detail' },
            h('div', { className: 'bt-mem-trace' },
              ['auto', 'tool', 'chat'].includes(originOf(row.source)) && h('small', null, row.source.replace(/^(auto|tool) /, '')),
              h(WriteHistory, { row, actions })),
            /\.m(?:d|arkdown)\b/i.test(row.text) && h('small', null, l('文件引用只保存路径，未读取文件正文。', 'File references do not include file contents.')),
            !roster.readOnly && h('footer', null, deleting === row.key
              ? [button(l('取消', 'Cancel'), () => remove(null), { key: 'no', disabled }),
                button(l('确认删除', 'Confirm deletion'), () => change(() => actions.memoryForget(row.owner, row)), { key: 'yes', disabled })]
              : [button(l('编辑', 'Edit'), () => { edit(row); remove(null); fail('') }, { key: 'edit', disabled }, PencilIcon),
                button(l('删除', 'Delete'), () => remove(row.key), { key: 'del', disabled }),
                button(short ? l('转为长期记忆', 'Keep permanently') : l('转为短期记忆 · 7 天', 'Keep for 7 days'),
                  () => change(() => actions.memoryEdit(row.owner, row, row.text, short ? 'long' : 'short')), { key: 'move', disabled, className: short ? primary : 'bt-board-btn' })])))),
        visible.length > limit && button(l('显示更多', 'Show more'), () => more(n => n + 30)))))
}

function Heart() {
  return h('svg', { viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': true },
    h('path', { d: 'M10 17.5C7 15 1.5 11 1.5 6.8C1.5 2 7 1 10 4.8C13 1 18.5 2 18.5 6.8C18.5 11 13 15 10 17.5Z' }))
}

export function SwipeCard({ item, remaining, busy, readOnly, decide, edit }) {
  const drag = useRef(null)
  const locked = busy || readOnly
  const reset = () => {
    const node = drag.current?.node
    if (!node) return
    drag.current = null
    node.style.removeProperty('transform')
    delete node.dataset.choice
  }
  useEffect(() => {
    if (locked) reset()
    window.addEventListener('blur', reset)
    return () => { window.removeEventListener('blur', reset); reset() }
  }, [locked])
  const start = e => {
    if (locked || drag.current || !e.isPrimary || e.button !== 0) return
    const node = e.currentTarget
    node.setPointerCapture(e.pointerId)
    drag.current = { node, id: e.pointerId, x: e.clientX, y: e.clientY, width: node.offsetWidth,
      quiet: document.body.dataset.btEffects === 'off' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches }
  }
  const track = e => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const x = e.clientX - d.x, y = e.clientY - d.y
    if (locked || (!d.horizontal && Math.abs(y) > 8 && Math.abs(y) > Math.abs(x))) return reset()
    const choice = swipeChoice(x, y, d.width)
    if (e.type === 'pointerup') {
      reset()
      if (choice) decide(item, choice === 'keep' ? item.text : undefined)
      return
    }
    if (Math.abs(x) > 6) d.horizontal = true
    const offset = Math.sign(x) * Math.min(Math.abs(x), d.width * 0.72)
    d.node.style.transform = 'translateX(' + offset + 'px) rotate(' + (d.quiet ? 0 : offset / d.width * 14) + 'deg)'
    if (choice !== d.choice) { d.choice = choice; d.node.dataset.choice = choice }
  }
  const { source } = item
  const keep = l('保留', 'Keep'), discard = l('舍弃', 'Dismiss')
  return h('div', { className: 'bt-deck-stage' },
    h('div', { className: 'bt-deck-stack', 'data-more': remaining > 1 || undefined },
      h('article', { 'aria-label': l('待确认的记忆', 'Memory suggestion'), onPointerDown: start, onPointerMove: track,
        onPointerUp: track, onPointerCancel: reset, onLostPointerCapture: reset },
      h('div', { className: 'bt-board-line' }, h('span', null, h(MemoryIcon), source.twin ? source.name : scopeLabel(source)),
        h('small', null, l('剩余 ', 'Remaining ') + remaining)),
      h('b', { className: 'bt-deck-stamp', 'data-action': 'keep', 'aria-hidden': true }, keep),
      h('b', { className: 'bt-deck-stamp', 'data-action': 'dismiss', 'aria-hidden': true }, discard),
      h('strong', { 'aria-live': 'polite', 'data-long': item.text.length > 55 || undefined }, item.text),
      h('small', null, source.twin ? source.title : source.title + l(' · 最近 7 天', ' · Last 7 days')))),
    h('div', { className: 'bt-deck-actions' },
      button(l('左滑舍弃', 'Dismiss'), () => decide(item), { disabled: busy, 'aria-label': discard, 'data-action': 'dismiss' }, CloseIcon),
      button(l('编辑', 'Edit'), () => edit(item.hash), { disabled: locked }, PencilIcon),
      button(l('右滑保留', 'Keep'), () => decide(item, item.text), { disabled: locked, 'aria-label': keep, 'data-action': 'keep' }, Heart)))
}

function ReviewCard({ item, swipe, remaining, editing, edit, busy, readOnly, decide }) {
  const { source } = item
  if (editing === item.hash) return h(Editor, { title: l('编辑后保留 · ', 'Edit and keep · ') + scopeLabel(source),
    initial: item.text, cancel: () => edit(null), save: text => decide(item, text), busy: busy || readOnly })
  if (swipe) return h(SwipeCard, { item, remaining, edit, busy, readOnly, decide })
  return h('article', { className: 'bt-library-row' },
    h('div', { className: 'bt-board-line' }, h('small', null, scopeLabel(source))),
    source.name !== source.title && h('small', null, source.title),
    h('div', { className: 'bt-library-content' }, item.text),
    !editing && h('footer', null,
      button(l('舍弃', 'Dismiss'), () => decide(item), { disabled: busy }),
      button(l('编辑后保留', 'Edit first'), () => edit(item.hash), { disabled: busy || readOnly }),
      button(l('保留', 'Keep'), () => decide(item, item.text), { disabled: busy || readOnly, className: primary })))
}


const storageKey = 'ds-bot.review.v1'
function decisions() {
  try { return new Set(JSON.parse(localStorage.getItem(storageKey)) || []) } catch { return new Set() }
}

export function Weekly({ env, roster }) {
  const [swipe, toggle] = useState(() => {
    try { return localStorage.getItem('ds-bot.review.swipe') === 'true' } catch { return false }
  })
  const [opened, expand] = useState(false)
  const [limit, more] = useState(60)
  const [sources, setSources] = useState(() => reviewSources(env.sessions.getSnapshot(), roster))
  const [selected, select] = useState(() => new Set(sources.map(s => s.id)))
  const [items, show] = useState(null)
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const [progress, report] = useState(null)
  const [query, search] = useState('')
  const [editing, edit] = useState(null)
  const [saved, count] = useState(0)
  const controller = useRef()
  useEffect(() => () => controller.current?.abort(), [])
  const visible = opened ? sources.filter(s => (s.title + ' ' + scopeLabel(s)).toLowerCase().includes(query.trim().toLowerCase())) : []
  const run = async () => {
    const until = Date.now() + 1
    const from = until - 7 * 86400000
    controller.current = new AbortController()
    const { signal } = controller.current
    report(0); fail(''); count(0); show(null); edit(null)
    try {
      const data = await scanWeek({ sources: sources.filter(s => selected.has(s.id)), from, until,
        read: env.actions.reviewPage, progress: report, signal })
      const seen = decisions()
      const results = []
      for (const item of data.items) {
        signal.throwIfAborted()
        const hash = await decisionKey(item)
        if (!seen.has(hash)) results.push({ ...item, hash })
      }
      if (data.skipped) fail(data.skipped + l(' 个会话未能完整读取，请稍后重试。', ' chats could not be read completely. Retry later.'))
      show(results)
    } catch (e) { if (!signal.aborted) fail(e.message) } finally { report(null) }
  }
  const decide = async (item, text) => {
    if (busy || (text && roster.readOnly)) return
    wait(true)
    try {
      const { source, hash } = item
      if (text) {
        const id = source.owner ?? owner(roster)
        if (!id) throw new Error(l('请等待 Bot 启动', 'Wait for Bot startup'))
        const view = await env.actions.memoryView(id)
        await keepMemory(env.actions, { id, scope: source.scope }, view.entries, text, 'long', 'weekly')
        count(n => n + 1)
      }
      const seen = decisions()
      seen.add(hash)
      try { localStorage.setItem(storageKey, JSON.stringify([...seen].slice(-1500))) } catch { fail(l('本机无法记录回顾进度', 'Cannot remember review progress on this device')) }
      show(rows => rows.filter(row => row.hash !== hash)); edit(null)
    } catch (e) { fail(e.message) } finally { wait(false) }
  }
  return h('div', { className: 'bt-mem-page' },
    h('div', { className: 'bt-board-line bt-mem-tools' }, h('strong', null, l('每周回顾 · 最近 7 天', 'Weekly review · Last 7 days')),
      h('div', { className: 'bt-mem-mode' }, swipe ? l('滑卡模式', 'Swipe mode') : l('轻量列表 · 开启滑卡', 'List · Enable cards'),
        h(Switch, { on: swipe, label: l('滑卡模式', 'Swipe mode'), disabled: busy || !!editing, onChange: value => {
          toggle(value)
          try { localStorage.setItem('ds-bot.review.swipe', String(value)) } catch { /* Keep this tab usable. */ }
        } }))),
    h('small', null, l('从选中的会话筛选近 7 天的偏好，点「保留」或右滑才写入长期记忆。普通会话存入全体共享，Bot 和群聊各自保存。', 'Review preferences from selected chats. Keep or swipe right to save permanently. Ordinary chats suggest shared memories. Bot and group suggestions stay separate.')),
    error && h('div', { role: 'alert' }, error),
    items === null ? h('section', { className: 'bt-board-box' },
      h('div', { className: 'bt-board-line bt-mem-tools' },
        h('strong', null, l('回顾范围', 'Review scope')),
        progress === null ? button(l('开始回顾', 'Start review') + ' · ' + selected.size, run, { className: 'bt-board-btn bt-mem-primary', disabled: !selected.size || !roster.ready })
          : button(l('停止', 'Stop') + ' · ' + progress + '/' + selected.size, () => controller.current.abort())),
      h('details', { onToggle: e => expand(e.currentTarget.open) }, h('summary', null, l('选择会话', 'Choose chats') + ' · ' + selected.size + ' / ' + sources.length),
        h('input', { type: 'search', value: query, placeholder: l('搜索会话', 'Find chats'), onChange: e => search(e.target.value) }),
        h('div', { className: 'bt-mem-scopes' },
          button(l('全选匹配项', 'Select matches'), () => select(new Set(visible.map(s => s.id))), { disabled: progress !== null }),
          button(l('清空', 'Clear'), () => select(new Set()), { disabled: progress !== null }),
          button(l('更新列表', 'Reload'), () => {
            const rows = reviewSources(env.sessions.getSnapshot(), roster)
            setSources(rows); select(new Set(rows.map(s => s.id)))
          }, { disabled: progress !== null }, RefreshIcon)),
        h('div', { className: 'bt-mem-pick' }, visible.slice(0, limit).map(s => h('label', { key: s.id },
          h('input', { type: 'checkbox', disabled: progress !== null, checked: selected.has(s.id), onChange: e => {
            const next = new Set(selected)
            if (e.target.checked) next.add(s.id)
            else next.delete(s.id)
            select(next)
          } }), h('span', null, s.title), h('small', null, scopeLabel(s)))),
          visible.length > limit && button(l('显示更多', 'Show more'), () => more(n => n + 60)))))
      : h('section', { className: 'bt-board-box' },
        h('div', { className: 'bt-board-line' }, l('待确认 ', 'Pending ') + items.length + l(' · 已保留 ', ' · Kept ') + saved,
          button(l('重新选择会话', 'Choose again'), () => { show(null); fail(''); edit(null) }, { disabled: busy || !!editing })),
        !items.length && h('p', null, l('没有待确认的新建议', 'No new suggestions to review')),
        h('div', { className: swipe ? 'bt-review-deck' : 'bt-library-grid' },
          (swipe ? items.slice(0, 1) : items).map(item => h(ReviewCard, {
            key: item.hash, item, swipe, remaining: items.length, editing, edit, busy, readOnly: roster.readOnly, decide,
          })))))
}
