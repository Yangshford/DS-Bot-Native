import { createElement as h, useEffect, useState, useRef } from 'react'
import { caption as l } from './native-folders.js'
import { Knowledge, recipients } from './twin-knowledge.js'
import { Switch } from './ui/controls.js'
import { BotAvatar } from './mark.js'
import { btn, line, box, Inputs, SourcePicker } from './twin-input.js'

export const categories = {
  IDENTITY: ['身份与职责','Identity'], SOUL: ['人格与表达','Voice'], USER: ['用户画像','User profile'],
  AGENTS: ['工作习惯','Workflow'], DECISIONS: ['决策原则','Decisions'], MEMORY: ['个人经验','Experience'],
  KNOWLEDGE: ['团队知识','Knowledge'],
}
export const titleFor = kind => categories[kind] ? l(...categories[kind]) : kind

export function useChiefId(env, roster) {
  const [id, set] = useState(null)
  useEffect(() => {
    if (!roster.ready) return
    let alive = true
    const refresh = () => env.actions.twin({ op: 'status' }).then(r => { if (alive) set(r.active) }).catch(() => {})
    refresh()
    window.addEventListener('bt-chief-binding', refresh)
    return () => { alive = false; window.removeEventListener('bt-chief-binding', refresh) }
  }, [env.actions, roster.ready])
  return roster.mainBotIds?.includes(id) ? id : null
}

function Profile({ data, run, busy }) {
  const [kind, select] = useState('USER')
  const [draft, edit] = useState(null)
  const saved = data.profile[kind] || ''
  return h('div', { className: 'bt-twin-profile' },
    h('div', { className: 'bt-twin-menu' }, Object.keys(categories).filter(k => k !== 'KNOWLEDGE').map(k =>
      h('button', { key: k, type: 'button', 'aria-pressed': kind === k, disabled: draft !== null, onClick: () => select(k) },
        titleFor(k), h('small', null, k + '.md')))),
    box(line(h('strong', null, titleFor(kind)), h('small', null, kind + '.md')),
      draft === null ? h('div', { className: 'bt-library-content' }, saved || l('尚无内容。可直接编辑，或通过初始化生成建议。','No entries yet. Edit or import suggestions.'))
        : h('textarea', { rows: 12, autoFocus: true, value: draft, maxLength: 6000, onChange: e => edit(e.target.value) }),
      draft === null ? line(btn(l('编辑','Edit'), () => edit(saved))) :
        line(btn(l('取消','Cancel'), () => edit(null)), btn(l('保存档案','Save profile'), async () => {
          if (await run({ op: 'profile', kind, text: draft })) edit(null)
        }, busy, true)),
      h('small', null, l('仅供分身私聊使用。Bot 说明在「看板 → 编辑 Bot」中维护，不会自动复制到分身档案。','Private to Chief chats. Instructions in Overview → Edit Bot are separate from this profile.'))))
}

function CandidateList({ data, busy, run, SwipeCard, weeklySwipe }) {
  const [localSwipe, toggle] = useState(() => {
    try { return localStorage.getItem('ds-bot.review.swipe') === 'true' } catch { return false }
  })
  const swipe = weeklySwipe ?? localSwipe
  const [editing, edit] = useState(null)
  const [draft, type] = useState('')
  const [limit, more] = useState(16)
  const accept = async (row, text) => {
    if (await run({ op: 'decide', id: row.id, text })) edit(null)
  }
  const start = row => { edit(row.id); type(row.text) }
  const active = data.queue[0]
  const targets = row => row.audience.map(id => data.targets.find(t => t.id === id)?.label).filter(Boolean).join(' · ')
  const previous = row => row.conflict && h('small', null, l('现有规则 · ','Previous · ') + row.conflict)
  const audience = row => row.kind === 'KNOWLEDGE' && h('small', null, l('授权建议 · ','Suggested readers · ') + (targets(row) || l('暂不授权','None')))
  return h('div', { className: 'bt-mem-page bt-twin-inner' },
    line(h('strong', null, l('分身学习建议','Chief suggestions') + ' · ' + data.queue.length),
      h('small', null, l('未处理的建议将保留到下次回顾。','Suggestions stay pending until reviewed.')),
      weeklySwipe === undefined && h('div', { className: 'bt-mem-mode' }, swipe ? l('滑卡模式','Cards') : l('轻量列表','List'),
        h(Switch, { label: l('滑卡模式','Cards'), on: swipe, disabled: busy || !!editing, onChange: on => {
          toggle(on)
          try { localStorage.setItem('ds-bot.review.swipe', String(on)) } catch { /* per tab */ }
        } }))),
    swipe && active && !editing ? h('div', null, previous(active), audience(active),
      h(SwipeCard, { item: { ...active, hash: active.id, source: { name: titleFor(active.kind), title: active.source, twin: true } },
        remaining: data.queue.length, busy, decide: accept, edit: () => start(active) }))
      : h('div', { className: 'bt-twin-grid' }, ...data.queue.filter(row => !editing || editing === row.id).slice(0, limit).map(q =>
        h('article', { key: q.id, className: 'bt-library-row' },
          line(h('strong', null, titleFor(q.kind)), h('small', null, new Date(q.at).toLocaleDateString())),
          h('small', null, q.source), previous(q), audience(q),
          editing ? h('textarea', { rows: 7, maxLength: 1200, autoFocus: true, value: draft, onChange: e => type(e.target.value) })
            : h('div', { className: 'bt-library-content' }, q.text),
          h('footer', null,
            editing ? btn(l('取消','Cancel'), () => edit(null), busy) : btn(l('忽略','Ignore'), () => accept(q), busy),
            !editing && btn(l('编辑','Edit'), () => start(q), busy),
            btn(l('采纳','Accept'), () => accept(q, editing ? draft : q.text), busy || (editing && !draft.trim()), true))))),
    !editing && !swipe && data.queue.length > limit && btn(l('加载更多','More'), () => more(limit + 16)))
}

export function ChiefPanel({ env, roster, weekly, weeklySwipe, library, SwipeCard }) {
  const [data, set] = useState(null)
  const [rows, list] = useState([])
  const [page, go] = useState(library ? 'knowledge' : weekly ? 'queue' : 'profile')
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const controller = useRef(null)
  const call = env.actions.twin
  useEffect(() => {
    let alive = true
    call({ op: 'info' }).then(value => { if (alive) set(value) }).catch(e => { if (alive) fail(e.message) })
    return () => { alive = false; controller.current?.abort() }
  }, [call])
  useEffect(() => {
    if (page !== 'setup' && page !== 'learning') return
    let alive = true
    call({ op: 'sessions' }).then(result => { if (alive) list(result) }).catch(e => { if (alive) fail(e.message) })
    return () => { alive = false }
  }, [page, call])
  const run = async (args, next) => {
    if (controller.current) return false
    const request = new AbortController()
    controller.current = request
    wait(true); fail('')
    try {
      const updated = await call({ model: data?.model, ...args, revision: data?.revision }, request.signal)
      if (args.op === 'bind') window.dispatchEvent(new Event('bt-chief-binding'))
      set(args.op === 'bind' ? await call({ op: 'info' }) : { ...data, ...updated })
      if (next) go(next)
      return true
    } catch (e) { fail(e.message); return false }
    finally { controller.current = null; wait(false) }
  }
  const bot = roster.byId[data?.active]
  const props = { data, rows, busy, run, fail, env, SwipeCard, weeklySwipe }
  const tabs = [['profile', l('分身档案','Profile')], ['setup',l('初始化与学习','Set up')], ['queue',l('待确认','Review') + ' · ' + (data?.queue.length ?? 0)], ['learning', l('持续学习','Learning')], ['history', l('变更记录','History')]]
  return h('div', { className: 'bt-mem-page bt-twin' },
    error && line(h('span', { role: 'alert' }, error), btn(l('重新加载','Reload'), () => run({ op: 'info' }))),
    !data ? '…' : !bot ? box(h('strong', null, l('选择你的数字分身','Choose your Chief')),
      h('small', null, data.owner ? l('原分身已不可用。恢复原主 Bot 后继续。','Restore the original Main Bot to continue.') :
        l('选择已有主 Bot，保留原有会话、群聊与权限。绑定后停用旧版自动整理，持续学习需单独开启。','Keep an existing Main Bot, its chats, groups and permissions. Binding stops legacy auto-review. Learning starts off.')),
      !data.owner && roster.bots.filter(b => roster.mainBotIds.includes(b.id)).map(b =>
        h('div', { key: b.id, className: 'bt-board-line' }, h(BotAvatar, { bot: b, main: true, size: 32 }), h('strong', null, b.name),
          btn(l('设为数字分身','Set as Chief'), () => run({ op: 'bind', id: b.id }, 'setup'), busy, true)))) :
      h('div', { className: 'bt-mem-page bt-twin-inner' },
        line(h(BotAvatar, { bot, main: true, size: 36 }), h('strong', null, bot.name),
          weekly && h('small', null, l('与分身待确认共用队列','Shared with Chief review')), busy && btn(l('取消操作','Cancel operation'), () => controller.current?.abort())),
        !weekly && !library && h('div', { className: 'bt-mem-tabs' }, tabs.map(([key, title]) => h('button', { type: 'button', key, 'data-chief': key, disabled: busy,
          'aria-pressed': page === key, onClick: () => go(key) }, title))),
        page === 'knowledge' && h(Knowledge, props),
        page === 'setup' && h(Inputs, { ...props, model: data.model, submit: body => run({ op: 'analyze', ...body }, 'queue') }),
        page === 'learning' && h(Learning, props),
        page === 'profile' && h(Profile, props),
        page === 'queue' && !weekly && data.question && h(Interview, { ...props, key: data.question }),
        page === 'queue' && (data.queue.length ? h(CandidateList, props) : box(l('暂无分身建议。可在「我的数字分身」中初始化或开启持续学习。','No suggestions. Set up learning under My Chief.'))),
        page === 'history' && (data.history.length ? data.history.map(r => h('article', { key: r.id, className: 'bt-library-row' },
          line(h('strong', null, titleFor(r.kind)), h('small', null, new Date(r.at).toLocaleString(), ' · ', r.source)),
          r.kind === 'KNOWLEDGE' && h('small', null, recipients(data, r.from), ' → ', recipients(data, r.to)),
          h('small', null, r.before), h('div', { className: 'bt-library-content' }, r.after),
          r.kind !== 'KNOWLEDGE' && r.after === data.profile[r.kind] && line(btn(l('撤销','Undo'), () => run({ op: 'undo', id: r.id }), busy)))) : box(l('还没有变更','No changes yet')))))
}

function Learning({ data, rows, run, busy }) {
  const [excluded, pick] = useState(data.exclusions)
  const save = enabled => run({ op: 'learning', exclusions: excluded, enabled,
    ...(enabled && data.learning ? { model: data.learningModel } : {}) })
  return h('div', { className: 'bt-twin-grid' },
    box(h('strong', null, l('整个 DSH · 增量学习','All DSH · Incremental learning')),
      h('small', null, l('绑定分身后停用旧版自动整理。开启后，将本人新增发言分批交给下方模型。恢复学习时会补扫暂停期间的消息。','Binding replaces automatic review. New messages are sent to the model below while enabled. Resuming catches up.')),
      h('small', null, data.learning ? data.learningModel : data.model),
      line(btn(data.learning ? l('暂停学习','Pause') : l('开启学习','Enable learning'), () => save(!data.learning), busy || (!data.learning && !data.model), true),
        data.learning && btn(l('扫描新增','Scan now'), () => run({ op: 'scan' }), busy)),
      h('small', null, (data.scan.message ? l('扫描失败。请检查来源与模型，若已更换模型，请暂停后重新开启。', data.scan.message) : '') || (data.scan.running ? l('扫描中…','Scanning…') : data.lastScan ? new Date(data.lastScan).toLocaleString() : l('尚无扫描记录','No scans yet')))),
    box(line(h('strong', null, l('排除项目和会话','Exclusions')), btn(l('保存排除项','Save exclusions'), () => save(data.learning), busy)),
      h('small', null, l('排除项目也会排除其新会话，并移除相关待确认项。','Project exclusions include future chats and remove matching pending items.')),
      h(SourcePicker, { selected: excluded, set: pick, rows })))
}

function Interview({ data, busy, run }) {
  const [text, set] = useState('')
  return box(h('strong', null, l('Chief 想确认','Chief asks')), data.question,
    h('textarea', { rows: 2, value: text, onChange: e => set(e.target.value) }),
    line(btn(l('补充回答','Submit answer'), () => run({ op: 'analyze', material: [{ source: data.question, text }], ids: [] }), !text.trim() || busy),
      h('small', null, data.model)))
}

export const CHIEF_CSS = `
.bt-twin .bt-twin-box{display:flex;flex-direction:column;gap:14px;padding:20px;background:var(--bb-fill);border:1px solid var(--bb-rule);border-radius:12px;min-width:0;overflow-wrap:anywhere}
.bt-twin .bt-twin-line{display:flex;align-items:center;flex-wrap:wrap;gap:10px;justify-content:flex-start}
.bt-twin-grid,.bt-twin-profile{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr))}
.bt-twin-wide{grid-column:1/-1}
.bt-twin .bt-twin-inner{margin:0;width:100%}
.bt-twin-profile{grid-template-columns:206px minmax(0,1fr);align-items:start}
.bt-twin-menu{display:grid;gap:5px}
.bt-twin-menu button{display:flex;gap:8px;justify-content:space-between;align-items:center;padding:12px;border-radius:8px}
.bt-twin-menu button[aria-pressed=true]{color:var(--bb-blue);background:var(--bb-fill)}
.bt-twin-list{max-height:280px;overflow:auto;overscroll-behavior:contain;margin-block:8px}
.bt-twin-check{display:flex;align-items:center;padding:7px;gap:10px}
.bt-twin textarea{margin-top:6px;line-height:1.65}
.bt-twin [role=alert]{overflow-wrap:anywhere}
.bt-twin .bt-mem-tabs{flex-wrap:wrap}
.bt-twin input[type=file][hidden]{display:none}
@container (max-width:620px){.bt-twin-profile{grid-template-columns:1fr}.bt-twin-menu{grid-template-columns:repeat(2,minmax(0,1fr))}.bt-twin-menu button{padding:6px;flex-wrap:wrap}}
`
