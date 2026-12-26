import { createElement as h, useState } from 'react'
import { caption as l } from './native-folders.js'

export const btn = (text, onClick, disabled = false, primary = false) => h('button', { type: 'button',
  className: 'bt-board-btn' + (primary ? ' bt-mem-primary' : ''), disabled, onClick }, text)
export const line = (...children) => h('div', { className: 'bt-board-line bt-twin-line' }, ...children)
export const box = (...children) => h('section', { className: 'bt-twin-box' }, ...children)
export const check = (title, checked, change, key) => h('label', { key, className: 'bt-twin-check' },
  h('input', { type: 'checkbox', checked, onChange: e => change(e.target.checked) }), title)

export function SourcePicker({ rows, selected, set }) {
  const [query, search] = useState('')
  const [limit, more] = useState(40)
  const projects = new Map()
  for (const row of rows) if (row.project) projects.set('p:' + row.project, row.label)
  const list = [...projects, ...rows.map(row => ['s:' + row.id, row.title])]
    .filter(([, title]) => String(title).toLowerCase().includes(query.toLowerCase()))
  return h('div', null,
    h('input', { type: 'search', value: query, placeholder: l('搜索项目或会话', 'Search projects and chats'), onChange: e => search(e.target.value) }),
    h('div', { className: 'bt-twin-list' }, list.slice(0, limit).map(([id, title]) =>
      check((id.startsWith('p:') ? l('项目 · ', 'Project · ') : '') + title, selected.includes(id),
        on => set(on ? [...selected, id] : selected.filter(x => x !== id)), id)),
    list.length > limit && btn(l('更多', 'More'), () => more(limit + 40))))
}

export function Inputs({ model, rows, submit, busy, fail }) {
  const [docs, files] = useState([])
  const [days, range] = useState(30)
  const [ids, pick] = useState([])
  const [answers, write] = useState(['', '', ''])
  const [browse, open] = useState(false)
  const questions = [l('同事请你审代码时，你最先看什么？', 'What do you check first in a review?'),
    l('哪些事交给团队，哪些事需要先请示你？', 'When should Chief delegate or ask you first?'),
    l('向你汇报时，怎样表达最清楚？', 'What makes a report clear to you?')]
  const read = async event => {
    const input = [...event.target.files]
    files([])
    try {
      if (input.some(f => !/\.md$|\.markdown$/i.test(f.name)) || input.reduce((n, f) => n + f.size, 0) > 1048576) throw Error(l('请选择合计不超过 1 MiB 的 Markdown。', 'Select up to 1 MiB of Markdown.'))
      files(await Promise.all(input.map(async f => ({ source: f.name, text: await f.text() }))))
    } catch (e) { fail(e.message) }
  }
  const material = [...docs, ...answers.flatMap((answer, i) => answer.trim() ? [{ source: questions[i], text: answer }] : [])]
  return h('div', { className: 'bt-twin-grid' },
    box(h('strong', null, l('01　选择资料', '01　Sources')),
      h('small', null, l('个人画像 · Markdown，最多 1 MiB', 'Markdown profile · up to 1 MiB')),
      line(h('label', { className: 'bt-board-btn', tabIndex: 0, onKeyDown: e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.querySelector('input').click() }
        } }, l('选择 Markdown', 'Select Markdown'),
        h('input', { hidden: true, type: 'file', accept: '.md,.markdown', multiple: true, onChange: read })),
        h('small', null, docs.map(x => x.source).join(' · '))),
      line(btn(l('选择历史会话', 'Select history') + ' · ' + ids.length, () => open(!browse)),
        ...[7,30,90,0].map(d => h('button', { type: 'button', key: d, className: 'bt-board-btn', 'aria-pressed': days === d, onClick: () => range(d) }, d ? d + l(' 天','d') : l('全部','All')))),
      browse && line(btn(l('全选会话','All sessions'), () => pick(rows.map(r => 's:' + r.id)), !rows.length),
        btn(l('清空','Clear'), () => pick([]), !ids.length)),
      browse && h(SourcePicker, { rows, selected: ids, set: pick }),
      h('small', null, l('仅分析选中范围内的本人发言。排除规则优先。', 'Only your messages in selected sources. Exclusions take priority.'))),
    box(h('strong', null, l('02　分身访谈', '02　Interview')),
      h('small', null, l('可以跳过任意问题。分析后可继续补充。', 'Skip any question. You can add answers after analysis.')),
      ...questions.map((question, i) => h('label', { key: i }, question,
        h('textarea', { rows: 2, value: answers[i], onChange: e => write(answers.map((a, j) => i === j ? e.target.value : a)) })))),
    h('div', { className: 'bt-twin-wide' }, box(
      line(h('strong', null, l('03　生成候选', '03　Generate suggestions')), h('small', null, model || l('请先配置模型', 'Choose a model first'))),
      h('small', null, l('选中资料、访谈答案、已有规则摘要和团队名单会发给上方模型。采纳后才会改变档案。', 'Analysis sends selected material, answers, prior rules and the roster to this model. Only accepted items change the profile.')),
      line(btn(busy ? l('分析中…','Analyzing…') : l('开始分析','Analyze'), () => submit({ material, ids, days }), busy || !model || !(material.length || ids.length), true),
        h('small', null, docs.map(x => x.source).join(' · ')))) ))
}
