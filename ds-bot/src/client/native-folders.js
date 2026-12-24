import { createElement as h, useState } from 'react'
import { Dialog } from './ui/dialog.js'
import { language } from './i18n.js'
import { FolderIcon, PlusIcon } from './icons.js'

import { moveMember } from './native-categories.js'

export const caption = (zh, en) => language().startsWith('zh') ? zh : en

export function FolderDialog({ folders, folder, member, save, close }) {
  const [text, setText] = useState(folder?.name ?? '')
  const [creating, create] = useState(!member)
  const [removing, remove] = useState(false)
  const title = !creating ? caption('移动到', 'Move to') + ' · ' + member.name
    : removing ? caption('删除文件夹', 'Delete folder') : folder ? caption('管理文件夹', 'Manage folder') : caption('新建文件夹', 'New folder')
  const name = text.trim()
  const conflict = name && folders.some(f => f.id !== folder?.id && f.name.toLowerCase() === name.toLowerCase())
  const action = (label, onClick, attrs) => h('button', { type: 'button', onClick, ...attrs }, label)
  const submit = event => {
    event.preventDefault()
    if (!name || conflict) return
    if (folder) return save(folders.map(f => f.id === folder.id ? { ...f, name } : f))
    const id = crypto.randomUUID()
    const next = [...folders, { id, name, members: [] }]
    save(member ? moveMember(next, member.id, id) : next)
  }
  return h(Dialog, { portal: true, title, label: title, onClose: close, focusTrap: true, width: 340, className: 'bt-folder-dialog' },
    !creating ? h('div', { className: 'bt-folder-choices' },
      ...folders.map(f => action([h(FolderIcon, { key: 'icon' }), f.name], () => save(moveMember(folders, member.id, f.id)),
        { key: f.id, disabled: f.members.includes(member.id) })),
      action([h(PlusIcon, { key: 'add' }), caption('新建文件夹', 'New folder')], () => create(true)),
      folders.some(f => f.members.includes(member.id)) && action(caption('移出文件夹', 'Move out of folder'), () => save(moveMember(folders, member.id, null))))
      : removing ? h('div', null,
        h('p', null, caption('会话将移回上一级，聊天记录不受影响。', 'Chats move up one level. Their history is kept.')),
        h('footer', null, action(caption('取消', 'Cancel'), close), action(title, () => save(folders.filter(f => f.id !== folder.id)), { className: 'bt-folder-danger' })))
        : h('form', { onSubmit: submit },
          h('input', { autoFocus: true, value: text, maxLength: 40, onChange: e => setText(e.target.value), placeholder: caption('文件夹名称', 'Folder name'), 'aria-label': title }),
          conflict && h('p', { role: 'alert' }, caption('此名称已使用', 'Name already in use')),
          h('footer', null, folder && action(caption('删除文件夹', 'Delete folder'), () => remove(true), { className: 'bt-folder-danger' }),
            action(caption('取消', 'Cancel'), close),
            h('button', { type: 'submit', className: 'bt-folder-save', disabled: !name || !!conflict }, caption('保存', 'Save')))))
}
