import { needsSetup, setupKey } from './native-setup.js'
import { createElement as h, useEffect, useRef, useState } from 'react'
import { Dialog } from './ui/dialog.js'
import { BotAvatar } from './mark.js'
import { caption as l } from './native-folders.js'
import { reviewSources, scanWeek } from './native-review.js'
import { FileIcon } from './icons.js'

export function ChiefEntry({ env, bot, chat = false }) {
  const [open, toggle] = useState(() => needsSetup(bot))
  const close = () => {
    try { localStorage.setItem(setupKey(bot.id), 'later') } catch { /* This visit only. */ }
    toggle(false)
  }
  if (chat && !open) return null
  return h('div', { className: 'bt-chief-entry' },
    !chat && h('button', { type: 'button', className: 'bt-board-btn', onClick: () => toggle(true) },
      bot.instructions?.trim() ? l('分身档案', 'Chief profile') : l('初始化分身', 'Set up Chief')),
    open && h(ChiefSetup, { bot, env, close }))
}

const action = (text, onClick, disabled, primary) => h('button', { type: 'button', disabled, onClick,
  className: primary ? 'bt-soft bt-chief-primary' : 'bt-soft' }, text)

function ChiefSetup({ bot, env, close }) {
  const [original] = useState(bot.instructions ?? '')
  const [notes, type] = useState('')
  const [docs, files] = useState([])
  const [sources, list] = useState(null)
  const [query, search] = useState('')
  const [chosen, choose] = useState(new Set())
  const [draft, edit] = useState(null)
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const controller = useRef(null)
  const file = useRef(null)
  useEffect(() => () => controller.current?.abort(), [])
  const title = original.trim() ? l('编辑数字分身档案', 'Edit Chief profile') : l('初始化数字分身', 'Set up Chief')
  const cancel = () => {
    if (busy) return
    if ((notes || docs.length || draft !== null) && !window.confirm(l('放弃尚未保存的草稿？', 'Discard your unsaved draft?'))) return
    close()
  }
  const load = async event => {
    const input = [...event.target.files]
    event.target.value = ''
    wait(true); warn('')
    try {
      if (input.some(f => !/\.(md|markdown)$/i.test(f.name)) || [...docs, ...input].reduce((n, f) => n + f.size, 0) > 1024 * 1024) {
        throw new Error(l('请选择总计不超过 1 MiB 的 Markdown 文件。', 'Select Markdown files up to 1 MiB in total.'))
      }
      const additions = await Promise.all(input.map(async f => ({ name: f.name, size: f.size, text: await f.text() })))
      files([...docs, ...additions])
    } catch (e) { warn(e.message) } finally { wait(false) }
  }
  const build = async () => {
    wait(true); warn('')
    controller.current = new AbortController()
    const { signal } = controller.current
    try {
      const until = Date.now() + 1
      const { items, skipped } = await scanWeek({ from: until - 30 * 86400000, until, signal,
        sources: (sources ?? []).filter(row => chosen.has(row.id)), read: env.actions.reviewPage, progress() {} })
      if (signal.aborted) return
      const lines = [...new Set(items.map(item => item.text))]
      const parts = [original, notes, ...docs.map(doc => doc.text), lines.length
        ? [l('## 工作偏好', '## Preferences'), ...lines.map(text => '- ' + text)].join('\n') : '']
      const next = parts.map(text => text.trim()).filter(Boolean).join('\n\n')
      if (skipped) warn(l('部分会话读取失败，请核对草稿。', 'Some chats could not be read. Check the draft.'))
      else if (chosen.size && !lines.length) warn(l('未找到明确偏好，可直接补写。', 'No preferences found. Add your own notes.'))
      edit(next)
    } catch (e) { if (!signal.aborted) warn(e.message) } finally { wait(false); controller.current = null }
  }
  const save = async () => {
    const roster = env.roster.getSnapshot()
    const current = roster.bots.find(item => item.id === bot.id)
    if ((roster.mainBotIds?.[0] ?? roster.mainBotId) !== bot.id || !current || roster.readOnly || (current.instructions ?? '') !== original) {
      warn(l('主 Bot 或原说明已更改。请复制草稿，重新打开后核对。', 'Profile changed. Copy the draft and reopen to compare.'))
      return
    }
    wait(true); warn('')
    try {
      await env.actions.updateBot(bot.id, { instructions: draft.trim() })
      close()
    } catch (e) { warn(e.message) } finally { wait(false) }
  }
  const visible = sources?.filter(row => row.title.toLowerCase().includes(query.trim().toLowerCase()))
  return h(Dialog, { portal: true, width: 660, maxHeight: '88vh', className: 'bt-chief-setup', title, label: title,
    focusTrap: true, closeOnBackdrop: false, onClose: cancel },
  h('div', { className: 'bt-chief-body' },
    h('div', { className: 'bt-chief-who' }, h(BotAvatar, { bot, size: 42, live: false, main: true }),
      h('div', null, h('strong', null, bot.name), h('small', null, draft === null
        ? l('选择资料或直接写下你的偏好。可跳过，稍后从看板继续。', 'Add context or write your preferences. You can also do this later.')
        : l('确认后将整份草稿写入主 Bot 的说明，后续对话会使用它。', 'Saving replaces this main Bot’s instructions with the entire draft.')))),
    draft === null ? h('div', { className: 'bt-chief-inputs' },
      h('label', null, l('你希望分身怎样工作？', 'How should Chief work?'),
        h('textarea', { value: notes, disabled: busy, rows: 4, onChange: e => type(e.target.value),
          placeholder: l('例如，周报先写风险。收到开发任务先拆分，涉及发布时等我确认。', 'Describe your role, preferred style and what needs your approval.') })),
      h('input', { ref: file, type: 'file', multiple: true, hidden: true, accept: '.md,.markdown', onChange: load }),
      h('div', { className: 'bt-chief-options' },
        h('button', { type: 'button', className: 'bt-soft', disabled: busy, onClick: () => file.current.click() }, h(FileIcon), l('导入 Markdown', 'Import Markdown')),
        action(l('选择 DSH 会话', 'Choose DSH chats') + (chosen.size ? ' · ' + chosen.size : ''), () => list(reviewSources(env.sessions.getSnapshot(), env.roster.getSnapshot())), busy)),
      docs.map((doc, i) => h('div', { className: 'bt-chief-options', key: i }, doc.name,
        action(l('移除', 'Remove'), () => files(docs.filter((_, index) => i !== index)), busy))),
      sources && h('div', { className: 'bt-chief-pick' },
        h('input', { type: 'search', placeholder: l('搜索会话', 'Search chats'), value: query, onChange: e => search(e.target.value) }),
        visible.map(row => h('label', { key: row.id }, h('input', { type: 'checkbox', checked: chosen.has(row.id), disabled: busy, onChange: e => {
          const next = new Set(chosen)
          if (e.target.checked) next.add(row.id)
          else next.delete(row.id)
          choose(next)
        } }), row.title))),
      h('small', null, l('仅在本机提取所选会话近 30 天里你明确表达的偏好。文档正文会加入草稿，保存前请检查隐私内容与指令。', 'Only your explicit preferences from the last 30 days of selected chats are extracted locally. Review imported text before saving.')))
      : h('label', null, l('主 Bot 说明 · 可编辑', 'Chief instructions · editable'),
        h('textarea', { className: 'bt-chief-draft', autoFocus: true, rows: 12, value: draft, disabled: busy, onChange: e => edit(e.target.value) }),
        h('small', null, draft.length + l(' 字 · 只保留长期适用的内容，详细资料可在长期记忆中分卡导入。', ' characters · Keep it concise. Import details as memory cards.'))),
    error && h('div', { role: 'alert' }, error)),
  h('div', { className: 'bt-chief-actions' },
    draft === null ? action(original.trim() ? l('取消', 'Cancel') : l('暂时跳过', 'Skip for now'), cancel, busy)
      : action(l('重新选取', 'Start over'), () => {
        if (window.confirm(l('返回选择资料会清除本次草稿编辑，继续吗？', 'Discard draft edits and choose sources again?'))) { edit(null); warn('') }
      }, busy),
    busy && controller.current ? action(l('停止', 'Stop'), () => controller.current?.abort())
      : draft === null ? action(original.trim() && !chosen.size && !notes && !docs.length ? l('查看原说明', 'Review instructions') : l('生成草稿', 'Create draft'), build, busy, true)
        : action(l('保存到分身', 'Save to Chief'), save, busy || !draft.trim() || draft.trim() === original.trim(), true)))
}

export const CHIEF_CSS = `
.bt-chief-setup{display:flex;flex-direction:column;max-width:94vw;color:var(--bt-ink)}
.bt-chief-body{overflow:auto;min-height:0;display:flex;flex-direction:column;gap:18px;padding:16px 24px}
.bt-chief-who,.bt-chief-options,.bt-chief-actions,.bt-chief-pick label{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bt-chief-who>div{flex:1;min-width:160px}
.bt-chief-inputs{display:grid;gap:14px;min-width:0}
.bt-chief-options{overflow-wrap:anywhere}
.bt-chief-setup small{display:block;margin-top:4px;color:var(--bt-ink-2);line-height:1.6}
.bt-chief-setup textarea,.bt-chief-setup input[type=search]{box-sizing:border-box;display:block;width:100%;padding:12px;background:var(--bt-main);color:inherit;border:1px solid var(--bt-line-2);border-radius:10px;margin-top:8px;font:inherit;line-height:1.65;resize:vertical}
.bt-chief-pick{max-height:200px;overflow:auto}
.bt-chief-pick label{padding:6px;cursor:pointer}
.bt-chief-actions{padding:16px 24px;justify-content:space-between;border-top:1px solid var(--bt-line)}
.bt-chief-setup .bt-soft{border:1px solid var(--bt-line-2);padding:8px 14px;border-radius:8px;background:var(--bt-card);color:inherit;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.bt-chief-setup .bt-soft:hover{background:var(--bt-hover)}
.bt-chief-setup .bt-soft.bt-chief-primary{background:var(--bt-accent);color:var(--bt-accent-ink)}
.bt-chief-setup button:disabled{opacity:.55;cursor:default}
.bt-chief-setup [role=alert]{color:var(--bt-warn)}
`
