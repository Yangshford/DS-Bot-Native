import { activityTime, orderConversations } from '../shared/conversation-order.js'
import { partition } from './native-categories.js'
import { currentPart } from './text.js'

// Subscribe to just the current parts, never the text of a streaming answer.
export function activityKey(items, sessions) {
  return items.map(item => activityTime(sessions.byId[currentPart(item)]?.updatedAt)).join(',')
}

export function threadList(items, folders, key, tails) {
  const times = key.split(',')
  const ordered = orderConversations(items.map((item, i) => ({ item, i })), ({ item, i }) =>
    Math.max(+times[i] || 0, activityTime(tails?.[item.id]?.lastAt), activityTime(item.lastAt)))
    .map(entry => entry.item)
  // Pinning lifts a row out of its folder without changing its saved membership.
  const pinned = ordered.filter(item => item.pinned)
  const { rest, groups } = partition(ordered.filter(item => !item.pinned), folders)
  return { top: pinned.concat(rest), groups }
}

export function threadWorking(work, id, group) {
  if (group) return Boolean(work.rooms?.[id]?.some(entry => entry.botId !== undefined))
  const task = work.bots?.[id]
  return Boolean(task && task.roomId === undefined)
}

export function threadSignal({ pending, running, active, unread }) {
  if (pending) return 'waiting'
  if (running) return 'running'
  if (unread && !active) return 'unread'
  return null
}

// Some sidebar ancestors cancel wheel events for their own workspace tree.
// Keep native scrolling, including trackpad momentum, only inside an overflowing list.
export function keepThreadWheel(event) {
  const node = event.currentTarget
  if (!event.ctrlKey && !event.shiftKey && event.deltaY && node.scrollHeight > node.clientHeight) {
    event.stopPropagation()
  }
}

// Unlike a direct chat's indicator, a member's status includes its work in rooms.
export function memberStates(roster, statuses, sessions, work) {
  const bots = new Set(Object.keys(work.bots ?? {}).filter(id => work.bots[id]))
  const rooms = new Set(work.activeRooms)
  for (const [room, tasks] of Object.entries(work.rooms ?? {})) {
    if (tasks.length) rooms.add(room)
    for (const task of tasks) if (task.botId) bots.add(task.botId)
  }
  const waiting = new Set()
  for (const request of work.approvals ?? []) {
    if (request.botId) waiting.add(request.botId)
    if (request.roomId) waiting.add(request.roomId)
  }
  const state = (item, active) => {
    const id = currentPart(item)
    const status = statuses.get(id)
    if (item.blocked || status?.pendingInteraction != null || waiting.has(item.id)) return '2'
    if (status?.running || sessions.byId[id]?.running || active.has(item.id) || work.turns?.[id] > 0 || work.turns?.[item.id] > 0) return '1'
    return '0'
  }
  return roster.bots.map(bot => state(bot, bots)).join('') + roster.rooms.map(room => state(room, rooms)).join('')
}
