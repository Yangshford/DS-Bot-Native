import { createElement as h, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Switch } from './ui/controls.js'
import { GearIcon, PlusIcon, CloseIcon, LockIcon, ArrowUpIcon, PeopleIcon, ChevronRightIcon } from './icons.js'
import { PANEL, pending, chiefProfile } from './team-preview.js'
import { DEFAULT_PROMPT, reviewRequest } from './chief-review.js'

const useValue = source => useSyncExternalStore(source.subscribe, source.getSnapshot)
const el = (className, ...children) => h('div', { className: 'bt-tw-' + className }, ...children)
const button = (label, onClick, style = '', Icon, disabled = false) => h('button', {
  type: 'button', title: label, 'aria-label': label, className: 'bt-tw-button ' + style, onClick, disabled,
}, Icon && h(Icon), style.includes('icon-only') ? null : label)
const badge = (value, style = '') => h('span', { className: 'bt-tw-tag ' + style }, value)
const small = text => h('small', null, text)
const avatar = (name, group, mine = false) => el('avatar' + (mine ? ' mine' : group ? ' group' : ''), group ? h(PeopleIcon) : name.slice(0, 1))
const field = (label, value, set, maxLength = 36) => h('label', { className: 'bt-tw-field' }, label,
  h('input', { value, maxLength, onChange: e => set(e.target.value), autoComplete: 'off' }))
const toggler = (label, on, onChange) => h(Switch, { label, on, onChange })

export function TeamLinks({ env }) {
  const { preview, openTeam } = env
  const state = useValue(preview)
  const active = useValue(env.panels).activePanelId === PANEL
  const options = useValue(env.prefs)
  const section = (group, title) => {
    const list = state.chats.filter(c => c.group === group)
    const open = group ? !state.roomsClosed : !state.peopleClosed
    return h('section', { 'aria-label': title },
      el('row bt-native-head',
        h('button', { type: 'button', className: 'bt-native-fold', 'aria-expanded': open,
          onClick: () => preview.fold(group, !open) }, h(ChevronRightIcon), title, h('span', null, list.length)),
        button(group ? '新建同事群聊' : '添加同事', () => openTeam(state.current, group ? 'group' : 'add'), 'icon-only bt-native-icon', PlusIcon)),
      open && list.map(c => {
      const count = pending(c).length
      const current = active && c.id === state.current
      return h('div', { className: 'bt-native-row', key: c.id, 'data-active': current || undefined },
        h('button', { type: 'button', className: 'bt-native-open', 'data-team-chat': c.id, 'aria-current': current ? 'page' : undefined,
          onClick: () => openTeam(c.id, '') },
        avatar(c.name, c.group),
        h('span', { className: 'bt-native-text' }, h('span', null, c.name),
          options.previews && small(c.messages.at(-1)?.body || '开始对话')),
        count ? badge(count, 'pending') : null))
    }))
  }
  return h('section', { 'aria-label': '同事聊天' },
    el('row bt-native-head bt-tw-area',
      h('button', { type: 'button', className: 'bt-native-fold', 'aria-expanded': state.expanded,
        onClick: () => preview.expand(!state.expanded) }, h(ChevronRightIcon), '同事聊天', badge('试用', 'demo')),
      button('Chief 接待设置', () => openTeam(state.current, 'config'), 'icon-only bt-native-icon', GearIcon)),
    state.expanded && section(false, '同事单聊'),
    state.expanded && section(true, '同事群聊'))
}

function Add({ state, preview, close, group }) {
  const [name, setName] = useState('')
  const [employee, setEmployee] = useState('')
  const [ids, setIds] = useState([])
  const people = state.chats.filter(c => !c.group).map(c => c.members[0])
  const conflict = !group && (employee.trim() === state.employee || employee.trim() === 'self' || people.some(p => p.id === employee.trim()))
  const save = () => {
    const members = group ? people.filter(p => ids.includes(p.id)) : [{ id: employee.trim(), name: name.trim() }]
    preview.add(name.trim(), members, group)
    close()
  }
  return el('form',
    field(group ? '群聊名称' : '姓名', name, setName),
    group ? el('stack', small('选择至少两位模拟联系人'), people.map(p => h('label', { key: p.id, className: 'bt-tw-row' },
      h('input', { type: 'checkbox', checked: ids.includes(p.id), onChange: e => setIds(e.target.checked ? [...ids, p.id] : ids.filter(id => id !== p.id)) }), p.name)))
      : field('模拟工号', employee, setEmployee),
    conflict && small('该工号已使用，请换一个'),
    button(group ? '创建模拟群聊' : '添加模拟联系人', save, 'primary', null, !name.trim() || (group ? ids.length < 2 : !employee.trim() || conflict)),
    small('仅保存在本机，不会向真实同事发出邀请。'))
}

function Settings({ state, preview, close }) {
  const [config, setConfig] = useState(() => chiefProfile(state))
  const [name, setName] = useState(state.me)
  const [employee, setEmployee] = useState(state.employee)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [show, setShow] = useState(config.approved)
  const save = () => {
    if (state.chats.some(c => c.members.some(p => p.id === employee.trim())) || employee.trim() === 'self') {
      setError('该工号已被占用'); return
    }
    if (preview.save({ ...config, endpoint: config.endpoint.trim() }, name, employee)) close()
    else setError('请填写姓名、工号和有效的 HTTP(S) 或 mock 地址，不含账号、密码、查询串或锚点。')
  }
  const update = patch => setConfig(prev => ({ ...prev, ...patch }))
  return el('form',
    el('notice private-rule', el('row', h(LockIcon), '仅 Chief 对外接待'),
      small('同事只能提问。禁止操作设备、执行命令、读取私人记录或直接联系私人 Bot。提示词无法放宽权限。')),
    el('stack', h('strong', null, '可分享的资料'),
      el('row', el('grow', '联调文档位置'), toggler('允许分享联调文档位置', config.share, share => update({ share }))),
      el('row', el('grow', '也允许在群内分享'), toggler('也允许在群内分享', config.groupShare, groupShare => update({ groupShare }))),
      small('仅匹配已审核的示例问题。群聊还需明确点名 Chief。修改权限、提示词或接待身份会暂停自动代答。')),
    el('stack', h('label', { className: 'bt-tw-field' }, '接待提示词 · 草稿',
      h('textarea', { rows: 5, maxLength: 1600, value: config.prompt, onKeyDown: e => e.stopPropagation(),
        onChange: e => update({ prompt: e.target.value }) })),
      el('row', el('grow', small('仅本机保存，未接入模型。')), button('恢复默认', () => update({ prompt: DEFAULT_PROMPT }), 'soft'))),
    button('保存配置', save, 'primary'),
    h('details', null, h('summary', null, '身份与消息接口'),
      el('stack', field('本人显示名', name, setName), field('我的模拟工号', employee, setEmployee),
        field('Chief 消息接口', config.endpoint, endpoint => update({ endpoint }), 240),
        small('本地模拟，地址仅保存。不要填写真实凭据或敏感资料。'))),
    h('details', null, h('summary', null, '分身档案 · 模拟蒸馏'),
      el('stack', small('仅用虚构记录预览，不读取真实会话。'),
        ['DSH', 'Codex', 'Claude Code', 'OpenClaw', 'OMP'].map(s => h('label', { className: 'bt-tw-row', key: s },
          h('input', { type: 'checkbox', checked: config.sources.includes(s), onChange: e => {
            update({ sources: e.target.checked ? [...config.sources, s] : config.sources.filter(x => x !== s), approved: false })
            setShow(false)
          } }), s)),
        button('生成样例档案', () => setShow(true), 'soft', null, !config.sources.length),
        show && el('stack', el('notice', '接口维护 · 先给结论，再附查阅路径。涉及排期和审批时请本人处理。'),
          small(config.sources.join(' · ')), button(config.approved ? '撤回样例档案' : '确认样例档案', () => update({ approved: !config.approved }), 'soft')))),
    error && h('span', { role: 'alert' }, error),
    button('暂停全部自动代答', () => { preview.pauseAll(); close() }, 'outline'),
    button(confirm ? '确认清空并恢复示例' : '重置本机试用数据', () => {
      if (!confirm) { setConfirm(true); return }
      preview.reset(); close()
    }, 'danger'))
}

function Input({ inside = false, label, draft, onEdit, submit, fieldRef }) {
  const [text, setText] = useState(draft)
  const change = value => { setText(value); onEdit(value) }
  const send = () => {
    if (!text.trim()) return
    submit(text.trim())
    change('')
  }
  return el('compose' + (inside ? ' inside' : ''),
    h('textarea', { ref: fieldRef, value: text, rows: 2, maxLength: 4000, 'aria-label': inside ? '私下提问' : '本人消息',
      placeholder: inside ? '只问本机，不会对外发送' : '以本人身份' + label + '…',
      onChange: e => change(e.target.value),
      onKeyDown: e => {
        e.stopPropagation()
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); send() }
      } }),
    el('row', el('grow', small(inside ? '仅自己可见' : '本人 · 模拟发送')), button(label, send, 'primary', inside ? LockIcon : ArrowUpIcon, !text.trim())))
}

function Private({ mem, preview, chat, copy }) {
  const bottom = useRef(null)
  useLayoutEffect(() => { bottom.current?.scrollIntoView({ block: 'nearest' }) }, [mem.local.length])
  return h('div', { className: 'bt-tw-flex' },
    el('scroll', el('notice private', '仅本人可见 · 讨论内容不会自动发送给同事。'),
      mem.local.map((m, i) => h('div', { key: i, className: 'bt-tw-pair' },
        small('我 · 仅自己'), h('p', null, m.question), small('我的分身 · 模拟答复'), h('p', null, m.body),
        button('放入外发草稿', () => copy(m.body), 'soft'))), h('div', { ref: bottom })),
    h(Input, { inside: true, draft: mem.question, onEdit: v => { mem.question = v }, submit: text => preview.ask(chat.id, text), label: '仅问本机' }))
}

function Message({ chat, message: m, preview, reply, ask }) {
  const mine = m.senderId === 'self'
  const ai = m.kind === 'twin'
  const quoted = m.replyTo && chat.messages.find(item => item.id === m.replyTo)
  const reason = m.state === 'pending' && reviewRequest(m, chat.group, chiefProfile(preview.getSnapshot())).reason
  const time = new Date(m.at).toTimeString().slice(0, 5)
  return el('message' + (mine ? ' mine' : ''), avatar(m.name, false, mine),
    el('line', el('row', m.name, badge(ai ? 'AI 分身' : '本人', ai ? 'demo' : ''), small(time)),
      quoted && el('quote', quoted.body),
      el('bubble' + (ai ? ' twin' : ''), m.body),
      m.state === 'pending' && el('row ops',
        button('让 AI 回答', () => preview.answer(chat.id, m), 'soft', null, !!reason),
        button('本人回复', () => reply(m)), button('私下问', () => ask(m)), button('忽略', () => preview.take(chat.id, m, true))),
      m.state === 'generating' && el('row', small('Chief 正在核对公开资料…'), button('本人接管', () => reply(m), 'soft')),
      reason && el('row bt-tw-guard', h(LockIcon), small('Chief · ' + reason)),
      mine && m.botId === 'chief' && ai && small('Chief · 问题审核 → 公开资料查询 → 答复复核（模拟）'), m.state === 'ignored' && small('已忽略 · 仅自己可见')))
}

export function TeamPanel({ env }) {
  const { preview, pane } = env
  const state = useValue(preview)
  const c = state.chats.find(x => x.id === state.current)
  const mem = preview.privateState(c.id)
  const side = useValue(pane)
  const [revision, redraw] = useState(0)
  const scroll = useRef(null)
  const fieldRef = useRef(null)
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
  }, [c.id, c.messages.length])
  const target = pending(c).find(m => m.id === mem.reply)
  const count = pending(c).length
  const close = () => pane.set('')
  const toggle = name => pane.set(side === name ? '' : name)
  const reply = m => { preview.take(c.id, m); fieldRef.current?.focus() }
  const ask = m => {
    mem.question += (mem.question ? '\n' : '') + m.name + ' 问「' + m.body + '」我该怎么回？'
    redraw(n => n + 1)
    pane.set('private')
  }
  const copy = body => {
    const m = target ?? pending(c).at(-1)
    if (m) preview.take(c.id, m)
    mem.draft += (mem.draft ? '\n' : '') + body
    redraw(n => n + 1); close()
  }
  const bot = 'Chief'
  const key = JSON.stringify([c.id, state.botId, revision])
  return h('div', { className: 'bt-tw-app', onKeyDown: e => {
    if (e.key === 'Escape' && side && !e.defaultPrevented) { e.stopPropagation(); close() }
  } },
    el('flex',
      el('head bt-tw-row',
        el('grow', el('row', h('strong', null, c.name), count ? badge(count + ' 待回复', 'pending') : null),
          small(c.group ? [state.me, ...c.members.map(p => p.name)].join('、') : '工号 ' + c.members[0].id + ' · 双方可见')),
        el('row', small('自动代答'), toggler('自动代答', c.auto, on => preview.automate(c.id, on))),
        button('私下问', () => toggle('private'), side === 'private' ? 'soft' : 'outline', LockIcon),
        button('Chief 接待与权限', () => toggle('config'), 'icon-only', GearIcon),
        button('返回原会话', env.leave, 'icon-only', CloseIcon)),
      h('div', { className: 'bt-tw-scroll', ref: scroll },
        el('history', el('center', badge('本机模拟 · 不联网', 'demo'), small('由 ' + bot + ' 代答' + (c.group ? ' · 仅响应群内点名' : ''))),
          !c.messages.length && el('center', small('试着发送一条消息，或从下方模拟收信。')),
          c.messages.map(message => h(Message, { key: message.id, message, chat: c, preview, reply, ask })))),
      el('foot', target && el('row bt-tw-quote', el('grow', '回复 ' + target.name + ' · ' + target.body),
        button('取消引用', () => { mem.reply = null; redraw(n => n + 1) }, 'icon-only', CloseIcon)),
      h(Input, { key, fieldRef, draft: mem.draft, label: c.group ? '发送到群' : '发送给 ' + c.name,
        onEdit: value => { mem.draft = value }, submit: text => preview.human(c.id, text) }),
      el('row demo-bar', small('模拟收信'), button(c.group ? '@我的分身' : '同事提问', () => preview.simulate(c.id, 'question')),
        button(c.group ? '普通群消息' : '询问承诺', () => preview.simulate(c.id, c.group ? 'ordinary' : 'promise')),
        button('请求改电脑', () => preview.simulate(c.id, 'device')),
        button('索要隐私', () => preview.simulate(c.id, 'secret')),
        button('对方 AI', () => preview.simulate(c.id, 'twin'))),
      small(state.volatile ? '当前无法保存，刷新后数据丢失' : '试用消息保存在本机 · 私下问与草稿仅本窗口保留 · 请勿输入敏感信息'))),
    side && el('aside',
      el('head bt-tw-row', el('grow', h('strong', null, side === 'private' ? '私下问 · ' + bot : side === 'group' ? '新建同事群聊' : side === 'add' ? '添加同事' : 'Chief 接待与权限'),
        small(side === 'private' ? '仅本人可见 · ' + c.name : '团队分身 · 本机试用')),
      button('关闭侧栏', close, 'icon-only', CloseIcon)),
      side === 'private' ? h(Private, { key, chat: c, mem, preview, copy })
        : el('scroll', side === 'add' || side === 'group'
          ? h(Add, { key: side, preview, state, close, group: side === 'group' }) : h(Settings, { state, preview, close }))))
}
