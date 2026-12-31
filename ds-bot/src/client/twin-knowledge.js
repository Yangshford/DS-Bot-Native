import { createElement as h, useState } from 'react'
import { caption as l } from './native-folders.js'
import { btn, line, box, check } from './twin-input.js'

export function recipients(data, ids) {
  return ids.map(id => data.targets.find(t => t.id === id)?.label || l('已移除','Removed')).join(' · ') || l('未授权','No readers')
}
export function Knowledge({ data, run, busy }) {
  const [search, find] = useState('')
  const [editing, edit] = useState(null)
  const [limit, more] = useState(20)
  const filtered = data.knowledge.filter(k => (k.text + recipients(data, k.audience)).toLowerCase().includes(search.trim().toLowerCase()))
  const save = async () => {
    if (await run({ op: 'knowledge', ...editing })) edit(null)
  }
  return h('div', { className: 'bt-mem-page bt-twin-inner' },
    line(h('strong', null, l('知识库','Knowledge') + ' · ' + data.knowledge.length),
      btn(l('新增知识','Add knowledge'), () => edit({ text: '', audience: [] }), busy || !!editing)),
    h('small', null, l('跨项目复用一份规则，例如让两个测试 Bot 共用验收标准。手动指定读者，或采纳 Chief 的授权建议。Bot 授权仅用于私聊，群聊授权仅在该群有效。撤销不会删除历史消息。','Reuse one standard across projects. Choose readers or accept Chief’s suggestions. Direct and group permissions are separate. Revoking access does not erase past messages.')),
    editing ? box(h('textarea', { rows: 5, value: editing.text, maxLength: 1200, onChange: e => edit({ ...editing, text: e.target.value }) }),
      line(h('strong', null, l('允许读取','Readers')), btn(l('全部撤销','Clear all'), () => edit({ ...editing, audience: [] }))),
      h('div', { className: 'bt-twin-grid' }, ...data.targets.map(t =>
        check((t.id.startsWith('group:') ? l('群聊 · ','Group · ') : 'Bot · ') + t.label, editing.audience.includes(t.id),
          on => edit({ ...editing, audience: on ? [...editing.audience, t.id] : editing.audience.filter(id => id !== t.id) }), t.id))),
      line(btn(l('取消','Cancel'), () => edit(null), busy), btn(l('保存知识','Save knowledge'), save, busy || !editing.text.trim(), true))) :
      h('input', { type: 'search', placeholder: l('搜索规则、Bot 或群聊','Search rules or readers'), value: search, onChange: e => find(e.target.value) }),
    !editing && (filtered.length ? filtered.slice(0, limit).map(k => h('article', { key: k.id, className: 'bt-library-row' },
      line(h('small', null, recipients(data, k.audience)), h('time', null, new Date(k.at).toLocaleDateString())),
      h('div', { className: 'bt-library-content' }, k.text),
      h('footer', null, h('small', null, k.source), btn(l('编辑与授权','Edit access'), () => edit({ id: k.id, text: k.text, audience: k.audience }), busy)))) :
      box(l('没有匹配的知识。可以手动新增，或在每周回顾中采纳团队知识。','No matching entries. Add one or accept a knowledge suggestion.'))),
    !editing && filtered.length > limit && btn(l('加载更多','More'), () => more(limit + 20)))
}
