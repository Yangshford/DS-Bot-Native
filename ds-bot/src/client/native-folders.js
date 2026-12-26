import { createElement as h, useState } from 'react'
import { Dialog } from './ui/dialog.js'
import { SelectMenu } from './ui/controls.js'
import { language } from './i18n.js'
import { FolderIcon, PlusIcon } from './icons.js'

import { folderChoices, moveMember, removeFolder, saveFolder } from './native-categories.js'

export const caption = (zh, en) => language().startsWith('zh') ? zh : en

export function FolderDialog({ folders, folder, parent, member, save, close }) {
  const [destination, setDestination] = useState(folder?.parentId ?? parent?.id ?? '')
  const parentId = destination || undefined
  const choices = folderChoices(folders, folder?.id)
  const [text, setText] = useState(folder?.name ?? '')
  const [creating, create] = useState(!member)
  const [removing, remove] = useState(false)
  const title = !creating ? caption('移动到', 'Move to') + ' · ' + member.name
    : removing ? caption('删除文件夹', 'Delete folder') : folder ? caption('管理文件夹', 'Manage folder')
      : parent ? caption('新建子文件夹', 'New subfolder') : caption('新建文件夹', 'New folder')
  const name = text.trim()
  const conflict = name && folders.some(f => f.id !== folder?.id && f.parentId === parentId && f.name.toLowerCase() === name.toLowerCase())
  const action = (label, onClick, attrs) => h('button', { type: 'button', onClick, ...attrs }, label)
  const submit = event => {
    event.preventDefault()
    if (!name || conflict) return
    const id = folder?.id ?? crypto.randomUUID()
    const next = saveFolder(folders, id, name, parentId)
    save(member ? moveMember(next, member.id, id) : next)
  }
  const current = member && folders.find(f => f.members.includes(member.id))
  return h(Dialog, { portal: true, title, label: title, onClose: close, focusTrap: true, width: 400, className: 'bt-folder-dialog' },
    !creating ? h('div', { className: 'bt-folder-choices' },
      ...choices.map(({ value, label }) => action([h(FolderIcon, { key: 'icon' }), label], () => save(moveMember(folders, member.id, value)),
        { key: value, disabled: current?.id === value })),
      action([h(PlusIcon, { key: 'add' }), caption('新建文件夹', 'New folder')], () => create(true)),
      current && action(caption('移到顶层', 'Move to top level'), () => save(moveMember(folders, member.id, null))))
      : removing ? h('div', null,
        h('p', null, caption('会话和子文件夹将移到上一级，聊天记录不受影响。', 'Chats and subfolders move up one level. Chat history is kept.')),
        h('footer', null, action(caption('取消', 'Cancel'), close), action(title, () => save(removeFolder(folders, folder)), { className: 'bt-folder-danger' })))
        : h('form', { onSubmit: submit },
          h('input', { autoFocus: true, value: text, maxLength: 40, onChange: e => setText(e.target.value), placeholder: caption('文件夹名称', 'Folder name'), 'aria-label': title }),
          conflict && h('p', { role: 'alert' }, caption('此名称已使用', 'Name already in use')),
          choices.length > 0 && h('div', { className: 'bt-folder-parent' },
            caption('上级文件夹', 'Parent folder'),
            h(SelectMenu, { label: caption('上级文件夹', 'Parent folder'), value: destination, onChange: setDestination,
              options: [{ value: '', label: caption('顶层', 'Top level') }, ...choices] })),
          h('footer', null, folder && action(caption('删除文件夹', 'Delete folder'), () => remove(true), { className: 'bt-folder-danger' }),
            action(caption('取消', 'Cancel'), close),
            h('button', { type: 'submit', className: 'bt-folder-save', disabled: !name || !!conflict }, caption('保存', 'Save')))))
}
