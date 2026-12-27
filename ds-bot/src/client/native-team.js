// Only the host can establish a live, public dependency. A role or an
// unfinished task alone tells us nothing about who is waiting for whom.
export function teamSnapshot(room, entries, jobs = []) {
  const members = new Map(entries.map(entry => [entry.id, { entry, waitingFor: new Set() }]))
  for (const job of jobs) {
    const caller = members.get(job.waitingCallerId)
    if (caller && members.has(job.botId) && job.botId !== job.waitingCallerId) caller.waitingFor.add(job.botId)
  }
  const counts = { work: 0, ask: 0, waiting: 0, idle: 0 }
  for (const member of members.values()) {
    const { state } = member.entry
    member.state = state === 'idle' && member.waitingFor.size ? 'waiting' : state
    counts[member.state]++
  }
  const tasks = { done: 0, active: 0, review: 0, blocked: 0 }
  let total = 0
  for (const task of Object.values(room.tasks ?? {})) {
    if (!Object.hasOwn(tasks, task.status)) continue
    tasks[task.status]++
    total++
  }
  return { members, counts, tasks, total }
}
