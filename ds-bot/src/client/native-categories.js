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
    folders.push({ id: data.id, name, members, folded: data.folded === true })
  }
  return folders
}

export function moveMember(folders, member, to) {
  return folders.map(folder => {
    if (folder.id === to) return { ...folder, folded: false, members: [...new Set([...folder.members, member])] }
    return folder.members.includes(member) ? { ...folder, members: folder.members.filter(id => id !== member) } : folder
  })
}

export function partition(entries, folders) {
  const targets = new Map()
  const groups = folders.map(folder => {
    const items = []
    for (const id of folder.members) targets.set(id, items)
    return { folder, items }
  })
  const rest = []
  for (const item of entries) (targets.get(item.id) ?? rest).push(item)
  return { groups, rest }
}
