import { Component, createElement as h, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { FolderPanel, fileTab, fileTitle } from './native-folder-panel.js'
import { BotMark } from './mark.js'
import { bubbleTint } from './native-display.js'
import { GroupOverview } from './details-drawer.js'
import { Dialog } from './ui/dialog.js'
import { roomUsageIds, memberUsageIds, usageTotals } from './native-usage.js'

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
    const current = new Set([room.sessionId ?? room.id, ...Object.values(room.memberSessions ?? {})])
    const pending = JSON.parse(signature).filter(key => current.has(key) || !sessions.getSnapshot().projectionsBySession?.[key]?.values?.tokenUsage)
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
  const byMember = memberUsageIds(room)
  const rows = room.members.filter(key => roster.byId[key]).map(key => {
    const id = room.memberSessions?.[key]
    const parts = byMember.get(key)
    const usage = { ...usageTotals(list, parts), count: parts.length }
    return { key, id, usage, tint: bubbleTint(roster, key), member: roster.byId[key] }
  }).sort((a, b) => b.usage.total - a.usage.total)
  const rest = total.total - rows.reduce((n, r) => n + r.usage.total, 0)
  const percent = n => total.total ? (100 * n / total.total).toFixed(1) + '%' : '—'
  return h('div', { className: 'bt-room-inspect', 'data-summary': !sid || undefined },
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
        h('div', { className: 'bt-share' },
          rows.map(({ key, member, usage, tint }) => usage.total > 0 && h('span', { key, title: member.name + ' · ' + percent(usage.total),
            style: { flex: usage.total, background: tint } })),
          rest > 0 && h('span', { title: '群中转及未归属分段', style: { flex: rest, background: 'var(--bt-ink-2)' } })),
        h('h3', null, '成员用量'),
        rows.map(({ key, member, id, usage, tint }) =>
          h('button', { type: 'button', key, className: 'bt-room-detail', disabled: !id, onClick: () => select(key) },
            h(BotMark, { bot: member, size: 28 }),
            h('span', { className: 'bt-share-who' }, h('b', null, member.name),
              usage.count > usage.missing && h('small', null, usage.count + ' 段 · 输入 ' + number(usage.input) + '　输出 ' + number(usage.output)
                + (usage.input ? '　缓存命中 ' + (100 * usage.cached / usage.input).toFixed(1) + '%' : ''))),
            h('span', { className: 'bt-share-value' }, !usage.count ? '尚未执行' : usage.count === usage.missing ? '暂无记录' : number(usage.total) + ' tokens',
              usage.count > 0 && h('small', null, usage.missing ? usage.missing + ' 段缺数据' : percent(usage.total))),
            h('span', null, id ? '›' : ''),
            h('span', { className: 'bt-share-meter' }, h('span', { style: { width: total.total ? percent(usage.total) : 0, background: tint } })))),
        rest > 0 && h('p', null, '群中转及未归属分段 · ' + number(rest) + ' tokens · ' + percent(rest)),
        h('p', null, '成员用量含群内历史分段，点击查看当前分段。缺失记录未计入。')))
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
function useContextTabs(env, anchor, group) {
  const [hidden, setHidden] = useState('')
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
      const hide = []
      if (first >= 0 && first !== labels.lastIndexOf(text)) hide.push(first)
      if (group) {
        const fleet = env.slots.entries('conversation.view').find(entry => entry.options.id === 'fleet')
        const tab = fleet?.options.label
        const at = labels.indexOf(typeof tab === 'function' ? tab() : tab)
        if (at >= 0) hide.push(at)
      }
      setHidden(hide.map(i => '[data-conversation-tabs]>[role=tab]:nth-child(' + (i + 1) + '){display:none}').join(''))
    }
    const observer = new MutationObserver(sync)
    observer.observe(tabs, { childList: true, subtree: true, characterData: true })
    sync()
    return () => observer.disconnect()
  }, [env, anchor, group])
  return h('style', { ref: anchor }, hidden)
}

function GroupButton({ env, sessionId }) {
  const room = useSyncExternalStore(env.roster.subscribe, () => env.roster.getSnapshot().roomsById[sessionId])
  const [open, setOpen] = useState(false)
  const anchor = useRef(null)
  const style = useContextTabs(env, anchor, !!room)
  const bot = useSyncExternalStore(env.roster.subscribe, () => env.roster.getSnapshot().byId[sessionId])
  const [files, setFiles] = useState(false)
  if (!room && !bot) return style
  const show = () => {
    try {
      if (env.open?.(sessionId)) return
    } catch (error) {
      env.actions.reportError(error, 'group sidebar')
    }
    setOpen(true)
  }
  return h('div', { style: { display: 'flex', gap: 6 } }, style,
    h('button', { type: 'button', className: 'bt-soft bt-soft-sm bt-directory-action', onClick: () => {
      if (!env.open?.(sessionId, fileTab, fileTitle)) setFiles(true)
    } }, fileTitle),
    files && h(Dialog, { title: fileTitle, label: fileTitle, size: 'lg', onClose: () => setFiles(false) },
      h(FolderPanel, { key: sessionId, env, sessionId })),
    room && h('button', { type: 'button', className: 'bt-soft bt-soft-sm bt-group-action', title: '查看群成员状态与任务', onClick: show }, title),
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
      const offFiles = sidebar.registerTab({
        id: fileTab, title: fileTitle, single: true,
        available: (_, target) => {
          const state = env.roster.getSnapshot()
          return !!(state.roomsById[target?.sessionId] || state.byId[target?.sessionId])
        },
        component: ({ scope: target, visible }) => visible === false ? null
          : h(FolderPanel, { key: target.sessionId, env, sessionId: target.sessionId }),
      })
      env.open = (sessionId, type = id, label = title) => {
        if (sidebar.isTabEnabled?.(type) === false) return false
        sidebar.openTab({ type, title: label }, { sessionId })
        return true
      }
      return () => { env.open = undefined; offFiles?.(); dispose?.() }
    }, 'ds-bot: Better Sidebar group tab')
  })
  return () => { offContext?.(); remove?.(); fiber?.dispose?.() }
}

export const GROUP_PANEL_CSS = `
.bt-directories{height:100%;box-sizing:border-box;padding:12px;overflow:auto;font-size:13px;color:var(--bt-ink);overflow-wrap:anywhere}
.bt-directories input{box-sizing:border-box;width:100%;margin:12px 0;padding:8px 10px;border-radius:8px;border:1px solid var(--bt-line);background:var(--bt-card);color:inherit}
.bt-dir-row{display:flex;align-items:center;gap:8px;width:100%;border:none;background:none;padding:9px 6px;text-align:left;color:inherit;box-sizing:border-box;font:inherit;border-radius:8px}
button.bt-dir-row{cursor:pointer}
.bt-dir-row:hover{background:var(--bt-hover)}
.bt-dir-row>span{flex:1;min-width:0}
.bt-dir-row small,.bt-directories p{display:block;color:var(--bt-ink-2);margin-top:4px}
.bt-group-action,.bt-directory-action{white-space:nowrap;-webkit-app-region:no-drag}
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
.bt-room-inspect[data-summary]{box-sizing:border-box;width:100%;max-width:900px;margin:0 auto;padding:clamp(8px,3vw,40px) 12px;font-variant-numeric:tabular-nums}
.bt-room-inspect[data-summary] .bt-room-totals{background:var(--bt-card);border-radius:16px 16px 0 0;border:1px solid var(--bt-line);padding:22px 20px}
.bt-room-inspect[data-summary] .bt-room-totals strong{font-size:21px;width:100%}
.bt-room-inspect[data-summary]>.bt-role-options{border:1px solid var(--bt-line);border-top:none;border-radius:0 0 16px 16px;background:var(--bt-card)}
.bt-room-usage{padding:0 4px;font-size:14px}
.bt-room-usage h3{font-size:14px;margin:24px 8px 10px}
.bt-share{height:9px;display:flex;gap:2px;border-radius:6px;overflow:hidden;margin:18px 0;background:var(--bt-line)}
.bt-share-who{display:grid;min-width:0;text-align:left;gap:5px;overflow-wrap:anywhere}
.bt-room-detail small{font-size:12px;color:var(--bt-ink-2)}
.bt-share-value{display:grid;gap:5px;text-align:right;white-space:nowrap;margin-left:auto}
.bt-share-meter{position:absolute;bottom:7px;left:52px;right:32px;overflow:hidden;background:var(--bt-line);height:3px;border-radius:4px}
.bt-share-meter>span{display:block;height:100%}
.bt-room-usage p{font-size:12px;color:var(--bt-ink-2)}
.bt-room-detail{position:relative;display:flex;box-sizing:border-box;width:100%;align-items:center;gap:12px;padding:14px 12px 19px;margin-bottom:8px;border-radius:10px;border:1px solid var(--bt-line);background:var(--bt-card);color:inherit;font:inherit;cursor:pointer}
.bt-room-detail:disabled{cursor:default;color:var(--bt-ink-2)}
.bt-room-detail:not(:disabled):hover{background:var(--bt-hover)}
`
