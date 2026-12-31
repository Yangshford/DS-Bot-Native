// A room's own relay, the hidden member sessions and their archived parts
// can overlap. Only count each DSH session once; never include members' DMs.
export function roomUsageIds(room) {
  return [...new Set([room.sessionId ?? room.id, ...(room.ownParts ?? []), ...(room.parts ?? []),
    ...Object.values(room.memberSessions ?? {}), ...Object.values(room.memberParts ?? {}).flat()].filter(Boolean))]
}

// Keep the relay separate. If an id is ambiguous, leave it unattributed.
export function memberUsageIds(room) {
  const owners = new Map([room.sessionId ?? room.id, ...(room.ownParts ?? [])].map(id => [id, null]))
  const result = new Map()
  for (const key of room.members) {
    result.set(key, [])
    for (const id of [room.memberSessions?.[key], ...(room.memberParts?.[key] ?? [])]) {
      if (id) owners.set(id, owners.has(id) && owners.get(id) !== key ? null : key)
    }
  }
  for (const [id, key] of owners) if (key) result.get(key).push(id)
  return result
}

export function usageTotals(list, ids) {
  let input = 0
  let cached = 0
  let output = 0
  let missing = 0
  for (const id of new Set(ids)) {
    const usage = list.projectionsBySession?.[id]?.values?.tokenUsage
    if (!usage) { missing++; continue }
    cached += usage.cacheReadTokens ?? 0
    input += (usage.uncachedInputTokens ?? 0) + (usage.cacheWriteTokens ?? 0) + (usage.cacheReadTokens ?? 0)
    output += usage.outputTokens ?? 0
  }
  return { input, cached, output, total: input + output, missing }
}
