import { createElement as h, useEffect, useState, useSyncExternalStore } from 'react'
import { FolderIcon, FileIcon } from './icons.js'
import { call } from './api.js'
import { workRoots, fileReference } from './native-directories.js'

export const fileTab = 'ds-bot-directories'
export const fileTitle = '工作目录'

export function FolderPanel({ env, sessionId }) {
  const roster = useSyncExternalStore(env.roster.subscribe, env.roster.getSnapshot)
  const roots = [{ root: '', name: '当前会话', label: '主目录' }, ...workRoots(roster, sessionId)]
  const [location, go] = useState(null)
  const [page, show] = useState(null)
  const [filter, search] = useState('')
  const current = roots.find(r => r.root === location?.root && r.botId === location.botId)
  const available = !!current
  useEffect(() => {
    show(null)
    if (!available) return
    const ctl = new AbortController()
    const timer = setTimeout(() => {
      void call('workspace-list', { sessionId, ...location, quick: true, filter, limit: 80 }, ctl.signal)
        .then(result => { if (!ctl.signal.aborted) show(result) })
        .catch(() => { if (!ctl.signal.aborted) show({ error: true }) })
    }, filter ? 160 : 0)
    return () => { clearTimeout(timer); ctl.abort() }
  }, [sessionId, location, available, filter])
  const visit = next => { search(''); go(next) }
  const button = (label, click, key = label) => h('button', { key, type: 'button', className: 'bt-soft bt-soft-sm', onClick: click }, label)
  const folder = (name, detail, click, key) => h('button', { type: 'button', className: 'bt-dir-row', key, onClick: click },
    h(FolderIcon), h('span', null, name, detail && h('small', null, detail)))
  if (!current) return h('div', { className: 'bt-directories' },
    roots.map(({ root, name, label, botId }) => folder(name, label + (root ? ' · ' + root : ''), () => visit({ root, botId, path: '' }), root)),
    h('p', null, '在 Bot 或群设置的工作文件夹中添加目录。'))
  const { path, offset = 0 } = location
  return h('div', { className: 'bt-directories' },
    h('div', { className: 'bt-role-options' },
      button('全部目录', () => visit(null)),
      path && button('上一级', () => visit({ ...location, offset: 0, path: path.split('/').slice(0, -1).join('/') })),
      button('刷新', () => go({ ...location }))),
    h('b', null, current.name + '/' + path),
    h('input', { placeholder: '筛选本层文件与文件夹', value: filter, onChange: e => { search(e.target.value); go({ ...location, offset: 0 }) } }),
    !page ? h('p', null, '读取中…') : page.error ? h('p', null, '无法读取，请检查目录或权限。') :
      page.entries.length === 0 ? h('p', null, '本页没有可见文件') :
        page.entries.map(row => row.kind === 'dir' ? folder(row.name, '', () => visit({ ...location, path: row.path, offset: 0 }), row.path) :
          h('div', { className: 'bt-dir-row', key: row.path },
            h(FileIcon), h('span', null, row.name),
            button('定位', () => {
              void call('workspace-open', { sessionId, root: page.root, botId: current.botId, path: row.path, action: 'reveal' })
                .catch(error => env.actions.reportError(error, 'workspace-open'))
            }),
            fileReference(page.root, row.path) && button('@ 引用', () => env.actions.draftInsert(sessionId, fileReference(page.root, row.path), true)))),
    h('div', { className: 'bt-role-options' },
      offset > 0 && button('上一页', () => go({ ...location, offset: offset - 80 })),
      page?.truncated && button('下一页', () => go({ ...location, offset: offset + 80 }))))
}
