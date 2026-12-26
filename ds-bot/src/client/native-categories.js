// Native folders belong to this sidebar only. Never change the shared
// desktop sections, a Bot's working directory or a workspace membership.
export function folderList(input) {
  const ids = new Set()
  const used = new Set()
  const folders = []
  if (!Array.isArray(input)) return folders
  for (const data of input) {
    if (!data || typeof data.id !== 'string' || !data.id || ids.has(data.id)) continue
    const name = typeof data.name === 'string' && data.name.trim().slice(0, 40)
    if (!name) continue
    ids.add(data.id)
    const members = []
    for (const id of Array.isArray(data.members) ? data.members : []) {
      if (typeof id !== 'string' || used.has(id)) continue
      used.add(id)
      members.push(id)
    }
    folders.push({ id: data.id, name, members, folded: data.folded === true, parentId: data.parentId })
  }
  // Repair orphaned links and break each cycle without dropping any chats.
  const byId = new Map(folders.map(f => [f.id, f]))
  const done = new Set()
  for (const folder of folders) {
    const path = new Set()
    let node = folder
    while (!done.has(node)) {
      path.add(node)
      const parent = byId.get(node.parentId)
      if (!parent || path.has(parent)) {
        delete node.parentId
        break
      }
      node = parent
    }
    for (const item of path) done.add(item)
  }
  return folders
}

function reveal(folders, id) {
  const byId = new Map(folders.map(f => [f.id, f]))
  const open = new Set()
  for (let f = byId.get(id); f && !open.has(f); f = byId.get(f.parentId)) open.add(f)
  return folders.map(f => open.has(f) && f.folded ? { ...f, folded: false } : f)
}

export function moveMember(folders, member, to) {
  return reveal(folders.map(folder => {
    if (folder.id === to) return { ...folder, members: [...new Set([...folder.members, member])] }
    return folder.members.includes(member) ? { ...folder, members: folder.members.filter(id => id !== member) } : folder
  }), to)
}

export function saveFolder(folders, id, name, parentId) {
  const old = folders.find(f => f.id === id)
  const folder = { ...(old ?? { id, members: [], folded: false }), name, parentId }
  const next = old ? folders.map(f => f === old ? folder : f) : [...folders, folder]
  return reveal(folderList(next), parentId)
}

export function removeFolder(folders, target) {
  const { id, parentId, members } = target
  const names = new Set(folders.filter(f => f.parentId === parentId && f.id !== id).map(f => f.name.toLowerCase()))
  return folderList(folders.filter(f => f.id !== id).map(f => {
    if (f.id === parentId) return { ...f, members: f.members.concat(members), folded: false }
    if (f.parentId !== id) return f
    let name = f.name
    for (let n = 2; names.has(name.toLowerCase()); n++) {
      const suffix = ' (' + n + ')'
      name = f.name.slice(0, 40 - suffix.length) + suffix
    }
    names.add(name.toLowerCase())
    return { ...f, name, parentId }
  }))
}

// Walk in display order without relying on parents being created first.
function tree(folders, skip) {
  const children = new Map()
  for (const f of folders) {
    if (f.id === skip) continue
    if (!children.has(f.parentId)) children.set(f.parentId, [])
    children.get(f.parentId).push(f)
  }
  const rows = []
  const stack = (children.get(undefined) ?? []).map(folder => ({ folder, depth: 0 })).reverse()
  while (stack.length) {
    const row = stack.pop()
    rows.push(row)
    const nested = children.get(row.folder.id) ?? []
    for (let i = nested.length - 1; i >= 0; i--) stack.push({ folder: nested[i], depth: row.depth + 1 })
  }
  return rows
}

export function folderChoices(folders, skip) {
  const path = []
  return tree(folders, skip).map(({ folder, depth }) => {
    path.length = depth
    path.push(folder.name)
    return { value: folder.id, label: path.join(' / ') }
  })
}

export function partition(entries, folders) {
  const targets = new Map()
  const groups = tree(folders)
  for (const row of groups) {
    row.items = []
    row.count = 0
    for (const id of row.folder.members) targets.set(id, row.items)
  }
  const rest = []
  for (const item of entries) (targets.get(item.id) ?? rest).push(item)
  const byId = new Map(groups.map(row => [row.folder.id, row]))
  for (let i = groups.length - 1; i >= 0; i--) {
    const row = groups[i]
    row.count += row.items.length
    const parent = byId.get(row.folder.parentId)
    if (parent) parent.count += row.count
  }
  let hiddenBelow = Infinity
  const visible = groups.filter(({ folder, depth }) => {
    if (depth > hiddenBelow) return false
    hiddenBelow = folder.folded ? depth : Infinity
    return true
  })
  return { groups: visible, rest }
}
