import { Component, createElement as h, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { GroupOverview } from './details-drawer.js'
import { Dialog } from './ui/dialog.js'
import { roomUsageIds, usageTotals } from './native-usage.js'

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

function GroupContext({ env, room, roster, plugin, viewProps }) {
  const [selected, select] = useState(null)
  const sessions = env.sessions
  const ids = roomUsageIds(room)
  const signature = JSON.stringify(ids)
  const list = useSource(sessions)
  const members = room.members.filter(key => room.memberSessions?.[key] && roster.byId[key])
  const total = usageTotals(list, ids)
  const sid = members.includes(selected) ? room.memberSessions[selected] : null
  const values = list.projectionsBySession?.[sid]?.values
  useEffect(() => {
    let stopped = false
    const pending = JSON.parse(signature)
    // Refresh only the lightweight usage projections, never the chat history.
    const worker = async () => {
      while (!stopped && pending.length) {
        const id = pending.shift()
        try { await env.refresh(id) } catch { /* A pruned part may no longer be available. */ }
      }
    }
    void Promise.all([worker(), worker(), worker()])
    return () => { stopped = true }
  }, [env, signature])
  const number = n => n.toLocaleString()
  return h('div', { className: 'bt-room-inspect' },
    h('div', { className: 'bt-room-totals' },
      h('strong', null, '全群用量 ', total.missing === ids.length ? '暂无记录' : number(total.total) + ' tokens'),
      h('span', null, '输入 ' + number(total.input)),
      h('span', null, '输出 ' + number(total.output)),
      h('span', null, '缓存命中 ' + (total.input ? (total.cached * 100 / total.input).toFixed(1) + '%' : '—')),
      total.missing > 0 && h('small', null, total.missing + ' 个会话分段暂无用量记录')),
    h('div', { className: 'bt-role-options' },
      choice('all', '全群', sid ? selected : 'all', () => select(null)),
      members.map(key => choice(key, roster.byId[key].name, selected, select))),
    sid ? h(ViewBoundary, { key: sid }, h(plugin.component, { ...viewProps, sessionId: sid,
      useProjection: (key, pick) => pick ? pick(values?.[key]) : values?.[key] }))
      : h('div', { className: 'bt-room-usage' },
        h('h3', null, '成员用量'),
        room.members.map(key => {
          const member = roster.byId[key]
          if (!member) return null
          const id = room.memberSessions?.[key]
          const usage = id && usageTotals(list, [id])
          return h('button', { type: 'button', key, className: 'bt-room-detail', disabled: !id, onClick: () => select(key) },
            h('span', null, member.name),
            h('span', null, !id ? '尚未执行' : usage.missing ? '暂无用量记录' : number(usage.total) + ' tokens  ›'))
        }),
        h('p', null, '全群包含群会话和历史分段。选择成员查看其当前群内会话的上下文明细。')))
}

function installContext(slots, env) {
  const slot = 'conversation.view'
  return slots.inject(slot, () => {
    let current, dispose
    const sync = () => {
      const plugin = slots.entries(slot).find(e => e.options.id === 'context' && e.component !== Context)
      if (plugin === current) return
      current = plugin
      dispose?.()
      dispose = plugin && slots.register({ name: slot, id: 'context', label: plugin.options.label,
        order: plugin.options.order, priority: (plugin.options.priority ?? 0) - 1, locale: plugin.locale }, Context)
    }
    function Context(props) {
      const roster = useSource(env.roster)
      const room = roster.roomsById[props.sessionId]
      if (!current) return null
      return room ? h(GroupContext, { key: room.id, env, roster, room, plugin: current, viewProps: props })
        : h(current.component, props)
    }
    sync()
    const unsubscribe = slots.subscribe(slot, sync)
    return () => { unsubscribe(); dispose?.() }
  })
}

function GroupPanel({ env, sessionId }) {
  const roster = useSource(env.roster)
  const room = roster.roomsById[sessionId]
  if (!room) return null
  return h('div', { className: 'bt-room-panel' },
    h('div', { className: 'bt-drawer-body' },
      h(GroupOverview, { room, roster, actions: env.actions, tasksOnly: true,
        useWork: env.useWork, useComputer: env.useComputer })))
}

// The session header in DSH 0.4 lists all registrations, while the view
// renderer elects one per ID. Preserve the original position on wide screens
// and keep the sole visible entry on narrow screens. No session DOM is edited.
function useContextTabs(env, anchor) {
  const [hideAt, setHideAt] = useState(0)
  useLayoutEffect(() => {
    let parent = anchor.current
    while (parent && !parent.querySelector('[data-conversation-tabs]')) parent = parent.parentElement
    const tabs = parent?.querySelector('[data-conversation-tabs]')
    if (!tabs) return
    const sync = () => {
      const labels = [...tabs.children].map(node => node.textContent?.trim())
      const context = env.slots.entries('conversation.view').find(entry => entry.options.id === 'context')
      const label = context?.options.label
      const text = typeof label === 'function' ? label() : label
      const first = text ? labels.indexOf(text) : -1
      setHideAt(first >= 0 && first !== labels.lastIndexOf(text) ? first + 1 : 0)
    }
    const observer = new MutationObserver(sync)
    observer.observe(tabs, { childList: true, subtree: true, characterData: true })
    sync()
    return () => observer.disconnect()
  }, [env, anchor])
  return h('style', { ref: anchor }, hideAt ? '[data-conversation-tabs]>[role=tab]:nth-child(' + hideAt + '){display:none}' : '')
}

function GroupButton({ env, sessionId }) {
  const room = useSyncExternalStore(env.roster.subscribe, () => env.roster.getSnapshot().roomsById[sessionId])
  const [open, setOpen] = useState(false)
  const anchor = useRef(null)
  const style = useContextTabs(env, anchor)
  if (!room) return style
  const show = () => {
    try {
      if (env.open?.(sessionId)) return
    } catch (error) {
      env.actions.reportError(error, 'group sidebar')
    }
    setOpen(true)
  }
  return h('div', null, style,
    h('button', { type: 'button', className: 'bt-soft bt-soft-sm bt-group-action', title: '查看群成员状态与任务', onClick: show }, title),
    open ? h(Dialog, { title, label: title, size: 'lg', onClose: () => setOpen(false) },
      h(GroupPanel, { env, sessionId, key: sessionId })) : null)
}

export function installGroupPanel(ctx, sources) {
  const env = { ...sources, slots: ctx.slots, sessions: ctx.sessions.list,
    refresh: async sid => ctx.sessions.refreshProjections?.(sid),
    useWork: pick => pick(useSource(sources.work)),
    useComputer: pick => pick(useSource(sources.computer)) }
  const offContext = installContext(ctx.slots, env)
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
  return () => { offContext?.(); remove?.(); fiber?.dispose?.() }
}

export const GROUP_PANEL_CSS = `
.bt-group-action{white-space:nowrap;-webkit-app-region:no-drag}
.bt-role-templates{padding:12px 16px;font-size:13px;line-height:1.65}
.bt-role-templates>summary{cursor:pointer;color:var(--bt-accent)}
.bt-role-options{display:flex;align-items:center;flex-wrap:wrap;gap:5px;padding:8px 0}
.bt-role-options button[aria-pressed=true]{color:var(--bt-accent-ink);background:var(--bt-accent)}
.bt-room-panel{display:flex;flex-direction:column;min-width:0;min-height:0;height:100%;overflow:auto;color:var(--bt-ink)}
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
.bt-room-inspect{min-width:0;min-height:0;display:flex;flex-direction:column;height:100%;flex:1;overflow:auto;color:var(--bt-ink)}
.bt-room-totals,.bt-room-inspect>.bt-role-options{display:flex;align-items:center;gap:8px 16px;flex-wrap:wrap;padding:12px 18px;border-bottom:1px solid var(--bt-line);font-size:13px;color:var(--bt-ink-2)}
.bt-room-totals strong{font-size:16px;color:var(--bt-ink);margin-right:auto}
.bt-room-inspect>.bt-role-options{gap:6px}
.bt-room-usage{padding:4px 18px;font-size:14px}
.bt-room-usage p{font-size:12px;color:var(--bt-ink-2)}
.bt-room-detail{display:flex;width:100%;justify-content:space-between;align-items:center;gap:10px;padding:14px 8px;border:none;border-bottom:1px solid var(--bt-line);background:none;color:inherit;font:inherit;cursor:pointer}
.bt-room-detail:disabled{cursor:default;color:var(--bt-ink-2)}
.bt-room-detail:not(:disabled):hover{background:var(--bt-hover)}
`
