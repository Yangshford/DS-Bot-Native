import { createElement as h, useEffect, useRef, useState } from 'react'
import { caption as l } from './native-folders.js'
import { reviewSources, scanWeek, decisionKey } from './native-review.js'
import { RefreshIcon, PlusIcon } from './icons.js'

const button = (text, onClick, props, icon) => h('button', { type: 'button', className: 'bt-board-btn', onClick, ...props }, icon && h(icon), text)
const team = () => l('全部 Bot', 'All Bots')
const owner = roster => roster.mainBotIds?.[0] ?? roster.mainBotId ?? roster.bots[0]?.id
const scopeLabel = source => source.scope === 'team' ? team() : (source.scope === 'group' ? l('群聊', 'Group') : 'Bot') + ' · ' + source.name

function Editor({ initial = '', cancel, save, busy }) {
  const [text, setText] = useState(initial)
  return h('form', { className: 'bt-mem-editor', onSubmit: e => { e.preventDefault(); if (text.trim() && !busy) save(text.trim()) } },
    h('textarea', { autoFocus: true, value: text, rows: 3, maxLength: 500, onChange: e => setText(e.target.value),
      placeholder: l('写下一条需要记住的偏好或规则', 'Add a preference or rule'), 'aria-label': l('记忆内容', 'Memory text') }),
    h('footer', null, button(l('取消', 'Cancel'), cancel, { disabled: busy }),
      h('button', { type: 'submit', className: 'bt-board-btn bt-mem-primary', disabled: busy || !text.trim() }, l('保存', 'Save'))))
}

function MemoryList({ id, scope, actions, readOnly, revision }) {
  const [entries, show] = useState(null)
  const [error, fail] = useState('')
  const [editing, edit] = useState(null)
  const [deleting, remove] = useState(null)
  const [busy, wait] = useState(false)
  const [query, search] = useState('')
  const [version, retry] = useState(0)
  useEffect(() => {
    let stopped = false
    fail('')
    actions.memoryView(id).then(view => { if (!stopped) show(view.entries) }, e => { if (!stopped) fail(e.message) })
    return () => { stopped = true }
  }, [id, actions, revision, version])
  const change = async task => {
    wait(true); fail('')
    try {
      await task()
      edit(null); remove(null); retry(v => v + 1)
    } catch (e) { fail(e.message) } finally { wait(false) }
  }
  const visible = entries?.filter(row => row.scope === scope && !row.expired && row.text.toLowerCase().includes(query.trim().toLowerCase()))
  const disabled = readOnly || busy
  return h('section', { className: 'bt-board-box' },
    h('div', { className: 'bt-board-line bt-mem-tools' },
      h('input', { type: 'search', placeholder: l('搜索记忆', 'Search memories'), value: query, onChange: e => search(e.target.value) }),
      button(l('新增记忆', 'Add memory'), () => { edit('new'); remove(null) }, { disabled }, PlusIcon)),
    error && h('p', { role: 'alert' }, error, button(l('重试', 'Retry'), () => retry(v => v + 1))),
    editing === 'new' && h(Editor, { cancel: () => edit(null), busy: disabled, save: text => change(() => actions.memoryAdd(id, scope, text)) }),
    !error && !visible && h('p', null, l('正在读取…', 'Loading…')),
    !visible?.length && visible && !editing && h('p', null, query ? l('没有匹配的记忆', 'No matches') : l('还没有记忆。可以直接新增，或从每周回顾中保留。', 'Add a memory here or keep one from the weekly review.')),
    visible?.map(row => h('article', { key: row.id, className: 'bt-mem-entry' },
      h('small', null, [row.pinned && l('置顶', 'Pinned'), row.topic, row.added].filter(Boolean).join(' · ')),
      editing === row.id ? h(Editor, { initial: row.text, cancel: () => edit(null), busy: disabled, save: text => change(() => actions.memoryEdit(id, row, text)) })
        : h('div', null, row.text),
      !editing && !readOnly && h('footer', null, deleting === row.id
        ? [button(l('取消', 'Cancel'), () => remove(null), { key: 'no', disabled }),
          button(l('确认删除', 'Confirm deletion'), () => change(() => actions.memoryForget(id, row)), { key: 'yes', disabled })]
        : [button(l('编辑', 'Edit'), () => { edit(row.id); remove(null) }, { key: 'edit', disabled }),
          button(l('删除', 'Delete'), () => remove(row.id), { key: 'del', disabled })]))))
}

export function Memories({ roster, actions, revision }) {
  const [target, select] = useState('team')
  const scopes = [{ id: owner(roster), name: team(), scope: 'team' },
    ...roster.bots.map(bot => ({ id: bot.id, name: bot.name, scope: 'own' })),
    ...roster.rooms.map(room => ({ id: room.id, name: room.name, scope: 'group' }))]
  const selected = scopes.find(s => s.scope + ':' + s.id === target) ?? scopes[0]
  return h('div', { className: 'bt-mem-page' },
    h('strong', null, l('长期记忆', 'Long-term memory')),
    h('small', null, l('共享记忆对全部 Bot 生效。每个 Bot 和群聊也有自己的记忆。', 'Shared memories apply to all Bots. Bots and groups also keep separate memories.')),
    h('div', { className: 'bt-mem-scopes' }, scopes.map(s => button(scopeLabel(s), () => select(s.scope + ':' + s.id),
      { key: s.scope + s.id, 'aria-pressed': s === selected }))),
    selected.id && h(MemoryList, { key: selected.scope + selected.id, ...selected, actions, revision, readOnly: roster.readOnly }))
}

const storageKey = 'ds-bot.review.v1'
function decisions() {
  try { return new Set(JSON.parse(localStorage.getItem(storageKey)) || []) } catch { return new Set() }
}

export function Weekly({ env, roster }) {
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
        if (!view.entries.some(row => row.scope === source.scope && !row.expired && row.text === text)) {
          await env.actions.memoryAdd(id, source.scope, text)
        }
        count(n => n + 1)
      }
      const seen = decisions()
      seen.add(hash)
      try { localStorage.setItem(storageKey, JSON.stringify([...seen].slice(-1500))) } catch { fail(l('本机无法记录回顾进度', 'Cannot remember review progress on this device')) }
      show(rows => rows.filter(row => row.hash !== hash)); edit(null)
    } catch (e) { fail(e.message) } finally { wait(false) }
  }
  return h('div', { className: 'bt-mem-page' },
    h('strong', null, l('每周回顾 · 最近 7 天', 'Weekly review · Last 7 days')),
    h('small', null, l('按需在本机筛选你明确表达的偏好。普通会话的建议由全部 Bot 共享，Bot 和群聊的建议只保留在各自范围。', 'Find explicit preferences locally in your own messages. Ordinary chats suggest shared memories. Bot and group suggestions stay separate.')),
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
          button(l('重新选择会话', 'Choose again'), () => { show(null); fail('') }, { disabled: busy })),
        !items.length && h('p', null, l('没有待确认的新建议', 'No new suggestions to review')),
        items.map(item => h('article', { key: item.hash, className: 'bt-mem-entry' },
          h('small', null, scopeLabel(item.source) + (item.source.name === item.source.title ? '' : '　/　' + item.source.title)),
          editing === item.hash ? h(Editor, { initial: item.text, cancel: () => edit(null), save: text => decide(item, text), busy })
            : h('div', null, item.text),
          !editing && h('footer', null,
            button(l('忽略', 'Dismiss'), () => decide(item), { disabled: busy }),
            button(l('编辑后保留', 'Edit first'), () => edit(item.hash), { disabled: busy || roster.readOnly }),
            button(l('保留', 'Keep'), () => decide(item, item.text), { disabled: busy || roster.readOnly, className: 'bt-board-btn bt-mem-primary' }))))))
}
