import { createElement as h, useEffect, useState } from 'react'
import { caption as l } from './native-folders.js'
import { btn, line, box } from './twin-input.js'
import { Switch } from './ui/controls.js'

const states = {
  team: ['需要项目组','Team required'], pending: ['请你确认','Confirm'], ready: ['待派发','Ready'], self: ['Chief 处理中','Chief working'],
  queued: ['已排队','Queued'], running: ['执行中','In progress'], verify: ['核对回执','Check delivery'],
  incomplete: ['缺少交付回执','Missing results'], review: ['待 Chief 审核','Awaiting review'], blocked: ['执行中断','Interrupted'],
  approved: ['审核通过','Approved'], declined: ['已关闭','Closed'],
}
const types = { task: ['任务','Task'], review: ['代码审查','Code review'], project: ['项目','Project'], question: ['问答','Question'] }
const roles = { specialist: ['负责人','Specialist'], manager: ['项目经理','Manager'], developer: ['开发','Developer'], tester: ['测试','Tester'] }
const closed = job => ['approved','declined'].includes(job.status)
const needsOwner = job => ['team','pending','blocked','verify'].includes(job.status)
const filters = [
  ['open', ['处理中','Active'], job => !closed(job) && !needsOwner(job)],
  ['owner', ['需要你','Needs you'], needsOwner],
  ['closed', ['已结束','Finished'], closed],
]

function Rules({ settings, run, busy }) {
  const [draft, set] = useState(settings)
  const toggle = (key, label) => line(h(Switch, { label, on: draft[key], disabled: busy,
    onChange: value => set({ ...draft, [key]: value }) }), label)
  return box(h('strong', null, l('认领与分工','Intake and delegation')),
    toggle('auto', l('自动认领任务和项目','Claim tasks and projects automatically')),
    draft.auto && h('input', { type: 'search', value: draft.filter, maxLength: 120,
      placeholder: l('仅认领含这些词的需求，逗号分隔，留空不限','Keywords, comma separated. Empty matches all.'),
      onChange: e => set({ ...draft, filter: e.target.value }) }),
    h('small', null, l('普通问答与代码审查默认直接处理。敏感事项需确认。认领只在本机生效。','Questions and reviews start directly. Sensitive requests need confirmation. Claims are local.')),
    toggle('create', l('允许补齐项目成员并建群','Allow creating missing members and groups')),
    h('small', null, l('已有成员优先。每个新项目最多补齐项目经理、开发、测试各一名。','Reuse members first. At most one new manager, developer and tester for a project.')),
    line(l('Chief 每单最多派发','Chief dispatch limit'), ...[1,2,3].map(n =>
      h('button', { key: n, className: 'bt-board-btn', type: 'button', 'aria-pressed': draft.limit === n,
        onClick: () => set({ ...draft, limit: n }) }, n + l(' 次','')))),
    h('small', null, l('包含返工，适用于新单。项目经理的内部派发另计。','Includes revisions on new requests. Manager sub-tasks are separate.')),
    line(btn(l('保存规则','Save rules'), () => run({ ...draft, action: 'settings' }), busy || JSON.stringify(settings) === JSON.stringify(draft), true)))
}

function Detail({ job, roster, actions, run, busy, remind }) {
  const [verify, check] = useState(false)
  const doAction = action => run({ action, id: job.id })
  const phase = job.status
  const name = id => roster.byId[id]?.name ?? l('已移除','Removed')
  return box(line(h('strong', null, l(...types[job.kind])), h('small', null, l(...states[phase])),
    h('small', null, new Date(job.at).toLocaleString(), ' · ', job.key)),
    h('div', { className: 'bt-library-content' }, job.request),
    h('small', null, l('验收要求','Acceptance criteria')), h('div', null, job.criteria),
    job.sensitive && h('strong', null, l('涉及敏感事项，请核对范围和权限。','Check the scope and permissions.')),
    job.project && line(h('strong', null, job.project), job.room && btn(l('进入群聊','Open group'), () => actions.openSession(job.room))),
    line(...Object.entries(job.names).map(([role, id]) => h('small', { key: role }, l(...roles[role]), ' · ', name(id)))),
    h('small', null, l('派发','Dispatches') + ' ' + job.calls.length + ' / ' + job.limit + (job.ref ? ' · #' + job.ref : '')),
    ...job.calls.map((c, i) => h('div', { key: c.id }, (i + 1) + ' · ' + name(c.target) + ' · ' + new Date(c.at).toLocaleString(),
      c.gap && h('div', null, l('返工 · ','Revision · '), c.gap))),
    ...job.stages.map(stage => h('small', { key: stage.role }, l(...roles[stage.role]), ' · ',
      stage.ref && '#' + stage.ref + ' · ', stage.status === 'done' ? l('已交回','Returned') :
        stage.status === 'missing' ? l('暂无回执','No receipt') : stage.status)),
    job.summary && h('details', null, h('summary', null, l('查看交付摘要','Delivery summary')), h('div', { className: 'bt-library-content' }, job.summary)),
    job.answer && h('strong', null, l('审核结论','Decision')),
    job.answer && h('div', { className: 'bt-library-content' }, job.answer),
    job.evidence && h('small', null, l('依据 · ','Evidence · '), job.evidence),
    phase === 'team' && h('small', null, l('还没有匹配的项目群。请在「分工规则与技能」中允许建群，然后回到「处理中」提醒 Chief。','Allow team creation under Rules and skills, then notify Chief from Active.')),
    phase === 'verify' && h('small', null, l('请先核实原任务是否已送达。重新派发可能造成重复执行。','Check the original delivery before retrying to avoid duplicate work.')),
    line(phase === 'pending' && btn(l('允许处理','Allow'), () => doAction('allow'), busy, true),
      ['ready','review','self','incomplete'].includes(phase) && btn(l('提醒 Chief 处理','Notify Chief'), () => remind(job), busy, true),
      ['blocked','verify'].includes(phase) && job.calls.length < job.limit &&
        btn(verify ? l('确认已核实，允许重试','Verified, allow retry') : l('准备重试','Retry'), () => verify ? doAction('retry') : check(true), busy),
      ['team','pending','ready','review','self','blocked','incomplete','verify'].includes(phase) && btn(l('关闭此单','Close request'), () => doAction('decline'), busy)))
}

export function WorkDesk({ env, roster, go }) {
  const [data, set] = useState(null)
  const [error, fail] = useState('')
  const [notice, report] = useState('')
  const [busy, wait] = useState(false)
  const [page, select] = useState('open')
  const [id, focus] = useState(null)
  const [query, search] = useState('')
  const call = env.actions.twin
  useEffect(() => {
    let alive = true
    call({ op: 'status' }).then(async ({ active }) => {
      const info = active ? await call({ op: 'desk', action: 'view' }) : {}
      if (alive) set({ ...info, active })
    }).catch(e => { if (alive) fail(e.message) })
    return () => { alive = false }
  }, [call])
  const run = async args => {
    wait(true); fail(''); report('')
    try {
      const next = await call({ op: 'desk', revision: data.revision, ...args })
      set({ ...next, active: data.active })
      if (['allow','retry'].includes(args.action)) {
        select('open')
        await remind(next.jobs.find(job => job.id === args.id))
      } else if (args.action === 'settings') report(l('规则已保存','Rules saved'))
    } catch (e) { fail(e.message) } finally { wait(false) }
  }
  const send = async text => {
    wait(true); fail(''); report('')
    try {
      await env.actions.send(data.active, text)
      report(l('已发送给 Chief。处理后点击刷新查看进展。','Sent to Chief. Refresh after processing.'))
    } catch (e) { fail(e.message) } finally { wait(false) }
  }
  const remind = job => send('请用 chief_work status 核对任务 ' + job.id +
    '。若 ready 则 resume，若 self 或 review 则按原始要求处理并审核，incomplete 则检查缺失回执并决定返工。不要重复建单。')
  if (!data) return h('div', { role: 'status' }, error || '…')
  if (!data.active) return line(btn(l('先设置数字分身','Set up Chief first'), () => go('chief'), false, true))
  const jobs = data.jobs
  const filtered = jobs.filter(filters.find(f => f[0] === page)?.[2] ?? (() => false))
    .filter(job => [job.key, job.project, job.request, job.answer].join(' ').toLowerCase().includes(query.toLowerCase().trim()))
  const job = filtered.find(j => j.id === id) ?? filtered[0]
  const tabs = filters.map(([key, label, test]) => [key, l(...label) + ' · ' + jobs.filter(test).length])
  tabs.push(['rules', l('分工规则与技能','Rules and skills')])
  return h('div', { className: 'bt-mem-page bt-twin bt-work' },
    line(h('strong', null, l('任务台','Work desk')), btn(l('与 Chief 对话','Talk to Chief'), () => env.actions.openSession(data.active)),
      btn(l('刷新进度','Refresh status'), () => run({ action: 'view' }), busy)),
    h('div', { className: 'bt-mem-tabs' }, tabs.map(([key, label]) =>
      h('button', { key, type: 'button', 'data-work': key, 'aria-pressed': key === page, onClick: () => { select(key); search(''); report('') } }, label))),
    error && h('div', { role: 'alert' }, error), notice && h('small', { role: 'status' }, notice),
    page === 'rules' ? h('div', { className: 'bt-twin-grid' },
      h(Rules, { settings: data.settings, run, busy }),
      box(h('strong', null, l('成员技能','Member skills')),
        h('small', null, l('点击成员，在编辑器中展开「配置能力」，按成员设置技能、能力包和 MCP。','Open a member and expand Configure capabilities to change skills, packs and MCP.')),
        ...roster.bots.map(bot => h('button', { className: 'bt-board-btn', key: bot.id, type: 'button',
          onClick: () => env.actions.openSettings('bots', bot.id) }, bot.name, ' · ',
          [...(bot.capabilities ?? []), ...(bot.packs ?? [])].join(' · ') || bot.role || 'Bot'))))
      : h('div', { className: 'bt-work-columns' }, h('div', { className: 'bt-work-list' },
        h('input', { type: 'search', placeholder: l('搜索任务或结论','Search requests'), value: query, onChange: e => search(e.target.value) }),
        ...filtered.map(j => h('button', { key: j.id, type: 'button', 'aria-pressed': j === job, onClick: () => focus(j.id) },
          h('small', null, l(...types[j.kind]), ' · ', l(...states[j.status])), h('span', null, j.request)))),
        job ? h(Detail, { key: job.id, job, roster, actions: env.actions, busy, run, remind }) :
          box(h('strong', null, l('这里没有任务','No requests here')),
            h('small', null, l('把需求发给 Chief，例如「请组织开发和测试，交付一个离线报表」。收到认领后刷新进度。','Ask Chief to handle a request, then refresh.')))))
}

export const DESK_CSS = `
.bt-work-columns{display:grid;grid-template-columns:minmax(215px,32%) minmax(0,1fr);gap:18px;align-items:start}
.bt-work-list{display:grid;gap:6px;max-height:60vh;overflow:auto;min-width:0}
.bt-work-list button{display:grid;gap:6px;text-align:start;padding:12px;border:1px solid transparent;border-radius:10px;min-width:0}
.bt-work-list button[aria-pressed=true]{background:var(--bb-fill);border-color:var(--bb-rule)}
.bt-work-list button[aria-pressed=true] small{color:var(--bb-blue)}
.bt-work-list span{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.bt-work .bt-twin-box>.bt-board-btn{white-space:normal;overflow-wrap:anywhere;justify-content:flex-start;height:auto;min-height:34px}
.bt-work .bt-twin-box .bt-library-content{white-space:pre-wrap}
@container (max-width:650px){.bt-work-columns{grid-template-columns:1fr}.bt-work-list{max-height:180px}}
`
