// Only configured roots. workspace-list resolves these again against the current
// session's allowed roots, including member overrides in rooms without a fixed cwd.
export function workRoots(roster, sessionId) {
  const room = roster.roomsById?.[sessionId]
  const owner = room ?? roster.byId?.[sessionId]
  if (!owner) return []
  const dirs = new Map()
  const add = (path, botId, label) => {
    if (!path || dirs.has(path)) return
    dirs.set(path, { root: path, botId, label, name: path.split(/[\\/]/).filter(Boolean).pop() || path })
  }
  add(owner.workDir, undefined, '工作目录')
  for (const dir of owner.extraDirs ?? []) add(dir, undefined, '附加目录')
  if (room && room.workDir === undefined) {
    for (const id of room.members) {
      const bot = roster.byId[id]
      if (!bot || bot.private) continue
      add(Object.hasOwn(room.memberDirs ?? {}, id) ? room.memberDirs[id] : bot.workDir, id, bot.name)
      for (const dir of bot.extraDirs ?? []) add(dir, id, bot.name)
    }
  }
  return [...dirs.values()]
}

export function fileReference(root, path) {
  const full = root.replace(/[\\/]+$/, '') + '/' + path
  if (/["\n\r]/.test(full)) return null
  return '@"' + full.replace(/\\/g, '/') + '" '
}

export function directorySource(roster, list) {
  let last
  return {
    trigger: '@', name: 'ds-bot-directories', order: -15, showGroupTitle: false,
    async candidates({ sessionId }, { query, signal }) {
      const roots = workRoots(roster.getSnapshot(), sessionId)
      const scope = /^\+(\d+)\/(.*)$/.exec(query)
      if (!scope) return roots.flatMap((item, i) => {
        if (!(item.name + ' ' + item.label).toLowerCase().includes(query.toLowerCase())) return []
        return [{ name: item.name + '/', description: item.label + ' · ' + item.root, section: '工作目录',
          icon: 'folder', drill: true, value: '@+' + (i + 1) + '/' }]
      })
      const item = roots[Number(scope[1]) - 1]
      if (!item) return []
      const parts = scope[2].split('/')
      const needle = parts.pop().toLowerCase()
      try {
        const path = parts.map(decodeURIComponent).join('/')
        const params = { sessionId, root: item.root, botId: item.botId, path, limit: 40, quick: true, filter: needle }
        const key = JSON.stringify(params)
        if (last?.key !== key || Date.now() - last.at > 4000) {
          if (needle) {
            await new Promise(resolve => setTimeout(resolve, 100))
            if (signal?.aborted) return []
          }
          const page = await list('workspace-list', params, signal)
          if (signal?.aborted) return []
          last = { key, at: Date.now(), page }
        }
        const prefix = '@+' + scope[1] + '/'
        const up = parts.length ? [{ name: '上一级', icon: 'folder', value: prefix + parts.slice(0, -1).map(p => p + '/').join('') }] : []
        return up.concat(last.page.entries.slice(0, 40).flatMap(row => {
          const dir = row.kind === 'dir'
          const value = dir ? prefix + row.path.split('/').map(encodeURIComponent).join('/') + '/' : fileReference(last.page.root, row.path)
          return value ? [{ name: row.name + (dir ? '/' : ''), icon: dir ? 'folder' : 'file', drill: dir, value,
            section: item.name + (path ? '/' + path : '') }] : []
        }))
      } catch { return [] }
    },
    onPick: ({ candidate }) => ({ text: candidate.value, continue: candidate.value.startsWith('@+') }),
  }
}
