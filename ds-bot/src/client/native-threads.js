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
