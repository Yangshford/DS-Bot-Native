import { Component, createElement as h, useEffect, useState, useSyncExternalStore } from 'react'
import { GroupOverview } from './details-drawer.js'
import { Dialog } from './ui/dialog.js'
import { usageOf } from './text.js'

const id = 'ds-bot-group'
const title = '群动态'
const useSource = source => useSyncExternalStore(source.subscribe, source.getSnapshot)

class ViewBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? h('p', null, '该插件无法加载此成员的会话。') : this.props.children
  }
}

function choice(key, name, current, choose) {
  return h('button', { type: 'button', key, className: 'bt-soft bt-soft-sm', 'aria-pressed': current === key,
    onClick: () => choose(key) }, name)
}

function MemberView({ env, sid, plugin }) {
  const sessions = env.sessions
  const values = useSyncExternalStore(sessions.subscribe,
    () => sessions.getSnapshot().projectionsBySession?.[sid]?.values)
  useEffect(() => {
    void env.refresh(sid).catch(error => env.actions.reportError(error, 'group projections'))
  }, [env, sid])
  const usage = usageOf(sessions.getSnapshot(), [sid])
  return h('div', { className: 'bt-room-plugin' },
    h('div', { className: 'bt-note' }, usage || '暂无用量记录'),
    h(plugin.component, { sessionId: sid, host: 'sidebar',
      useProjection: (key, select) => select ? select(values?.[key]) : values?.[key] }))
}

function GroupPanel({ env, sessionId }) {
  const roster = useSource(env.roster)
  const room = roster.roomsById[sessionId]
  const [view, setView] = useState('status')
  const [selected, select] = useState(null)
  const slots = env.slots
  useSyncExternalStore(fn => slots.subscribe('conversation.view', fn), () => slots.entries('conversation.view'))
  if (!room) return null
  const tabs = (slots.entriesOfSlot?.('conversation.view') ?? slots.entries('conversation.view')).filter(entry => ['context', 'fleet'].includes(entry.options.id))
  const plugin = tabs.find(entry => entry.options.id === view)
  const members = room.members.filter(key => room.memberSessions?.[key] && roster.byId[key])
  const member = members.includes(selected) ? selected : members[0]
  const sid = room.memberSessions?.[member]
  return h('div', { className: 'bt-room-panel' },
    h('div', { className: 'bt-role-options' },
      choice('status', '成员与任务', plugin ? view : 'status', setView),
      tabs.map(({ options }) => choice(options.id, options.id === 'fleet' ? '编队' : '上下文', view, setView))),
    plugin ? h('div', { className: 'bt-room-inspect' },
      h('div', { className: 'bt-role-options' }, members.map(key => choice(key, roster.byId[key].name, member, select))),
      sid ? h(ViewBoundary, { key: view + sid },
        h(MemberView, { env, sid, plugin }))
        : h('p', null, '还没有成员执行过任务。'))
      : h('div', { className: 'bt-drawer-body' },
        h(GroupOverview, { room, roster, actions: env.actions,
          inspect: tabs.some(entry => entry.options.id === 'context')
            ? key => { select(key); setView('context') } : undefined,
          useWork: env.useWork, useComputer: env.useComputer,
          openSettings: () => env.actions.openSettings('groups', room.id) })))
}

function GroupButton({ env, sessionId }) {
  const room = useSyncExternalStore(env.roster.subscribe, () => env.roster.getSnapshot().roomsById[sessionId])
  const [open, setOpen] = useState(false)
  if (!room) return null
  const show = () => {
    try {
      if (env.open?.(sessionId)) return
    } catch (error) {
      env.actions.reportError(error, 'group sidebar')
    }
    setOpen(true)
  }
  return h('div', null,
    h('button', { type: 'button', className: 'bt-soft bt-soft-sm bt-group-action', title: '查看群成员状态与任务', onClick: show }, title),
    open ? h(Dialog, { title, label: title, size: 'lg', onClose: () => setOpen(false) },
      h(GroupPanel, { env, sessionId, key: sessionId })) : null)
}

export function installGroupPanel(ctx, sources) {
  const env = { ...sources, slots: ctx.slots, sessions: ctx.sessions.list,
    refresh: async sid => ctx.sessions.refreshProjections?.(sid),
    useWork: pick => pick(useSource(sources.work)),
    useComputer: pick => pick(useSource(sources.computer)) }
  const slot = 'conversation.session.header.utilities'
  const remove = ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id, order: -10 },
    ({ sessionId }) => h(GroupButton, { env, sessionId })))
  const fiber = ctx.inject(['betterSidebar'], scope => {
    scope.effect(() => {
      const sidebar = scope.betterSidebar
      if (!sidebar?.registerTab || !sidebar.openTab) return
      const dispose = sidebar.registerTab({
        id, title, single: true,
        available: (_, target) => !!env.roster.getSnapshot().roomsById[target?.sessionId],
        component: ({ scope: target, visible }) => visible === false ? null
          : h(GroupPanel, { key: target.sessionId, env, sessionId: target.sessionId }),
      })
      env.open = sessionId => {
        if (sidebar.isTabEnabled?.(id) === false) return false
        sidebar.openTab({ type: id, title }, { sessionId })
        return true
      }
      return () => { env.open = undefined; dispose?.() }
    }, 'ds-bot: Better Sidebar group tab')
  })
  return () => { remove?.(); fiber?.dispose?.() }
}

export const GROUP_PANEL_CSS = `
.bt-group-action{white-space:nowrap;-webkit-app-region:no-drag}
.bt-role-templates{padding:12px 16px;font-size:13px;line-height:1.65}
.bt-role-templates>summary{cursor:pointer;color:var(--bt-accent)}
.bt-role-options{display:flex;align-items:center;flex-wrap:wrap;gap:5px;padding:8px 0}
.bt-role-options button[aria-pressed=true]{color:var(--bt-accent-ink);background:var(--bt-accent)}
.bt-room-panel{display:flex;flex-direction:column;min-width:0;min-height:0;height:100%;overflow:auto;color:var(--bt-ink)}
.bt-room-panel>.bt-role-options,.bt-room-inspect>.bt-role-options{padding:10px 12px;border-bottom:1px solid var(--bt-line)}
.bt-room-panel>.bt-drawer-body>*{flex-shrink:0}
.bt-room-panel .bt-member-state:not(.bt-mw-ask){color:var(--bt-ink-2)}
.bt-room-panel .bt-member-what{white-space:normal;overflow-wrap:anywhere}
.bt-room-panel .bt-member-open{align-items:flex-start}
.bt-room-panel .bt-member-name{font-weight:600}
.bt-team-summary{display:grid;gap:10px;margin:6px 0 12px;color:var(--bt-ink-2);font-size:12px}
.bt-team-stats{display:flex;align-items:center;flex-wrap:wrap;gap:4px 14px}
.bt-team-stats strong{color:var(--bt-ink);font-weight:600}
.bt-team-state{display:inline-flex;align-items:center;gap:5px;flex:none;color:var(--bt-ink-2);font-size:12px;font-weight:400}
.bt-team-state:before{content:"";width:6px;height:6px;background:currentColor;border-radius:50%}
.bt-team-state[data-state=work]{color:var(--bt-green,var(--bt-accent))}
.bt-team-state[data-state=ask],.bt-team-state[data-state=waiting]{color:var(--bt-warn)}
.bt-team-bar{height:4px;border-radius:4px;display:flex;overflow:hidden;gap:2px;margin-top:8px}
.bt-team-bar span{background:var(--bt-line)}
.bt-team-bar [data-status=done]{background:var(--bt-green,var(--bt-accent))}
.bt-team-bar [data-status=review]{background:var(--bt-accent)}
.bt-team-bar [data-status=blocked]{background:var(--bt-warn)}
.bt-team-goal,.bt-team-update,.bt-team-wait{font-size:12px;line-height:18px;white-space:normal;overflow-wrap:anywhere}
.bt-team-update{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:var(--bt-ink-2)}
.bt-team-wait{color:var(--bt-warn)}
.bt-room-panel .bt-member-text{gap:3px}
.bt-room-panel .bt-member-line{flex-wrap:wrap}
.bt-room-panel .bt-member-name{max-width:100%}
.bt-room-panel .bt-member+.bt-member{border-radius:0;border-top:1px solid var(--bt-line);padding-top:4px;margin-top:4px}
.bt-room-plugin>.bt-note{padding:10px 12px}
.bt-room-inspect{min-width:0;overflow:auto}
`
