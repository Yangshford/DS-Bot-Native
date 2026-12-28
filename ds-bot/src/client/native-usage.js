// A room's own relay, the hidden member sessions and their archived parts
// can overlap. Only count each DSH session once; never include members' DMs.
export function roomUsageIds(room) {
  return [...new Set([room.sessionId ?? room.id, ...(room.ownParts ?? []), ...(room.parts ?? []),
    ...Object.values(room.memberSessions ?? {})].filter(Boolean))]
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
