import { createElement as h, useState } from 'react'
import { SelectMenu, Switch } from './ui/controls.js'
import { language } from './i18n.js'
import { modelsFor, botEngineOf } from './agent-routes.js'
import { presetName } from './permission-picker.js'
import { builtins, jobFor, jobList, jobPrompt, instructionsOf, roleDefault } from '../shared/native-roles.js'

const l = (zh, en) => language().startsWith('zh') ? zh : en
const option = (value, label) => ({ value, label })
const empty = { name: '', text: '', skills: [], model: '', permission: '', delegate: false }
const asForm = job => ({ ...job, skills: job.skills.join('\n') })
const parse = form => ({ ...form, skills: [...new Set(form.skills.split(/[\n,，]/).map(s => s.trim()).filter(Boolean))] })
const button = (label, onClick, disabled, primary = false) => h('button', {
  type: 'button', className: 'bt-board-btn' + (primary ? ' bt-job-primary' : ''), disabled, onClick,
}, label)
const members = (roster, id) => id ? roster.bots.filter(bot => bot.jobId === id) : []

export function JobSelect({ roster, bot, value, onChange, disabled }) {
  const legacy = value === undefined && bot && roleDefault(bot)
  const label = l('岗位预设', 'Role preset')
  return h(SelectMenu, { label, value: legacy ? 'legacy' : value ?? '', disabled, onChange,
    options: [
      ...(legacy ? [option('legacy', l('沿用旧版规则', 'Legacy behavior'))] : []),
      option('', l('无岗位', 'No preset')),
      ...jobList(roster.jobPresets).map(job => option(job.id, job.name)),
    ] })
}

export function JobBinding({ bot, roster, save, actions, run, disabled, Row }) {
  const job = jobFor(bot, roster.jobPresets)
  const mode = bot.jobMode ?? 'supplement'
  const inherits = job && mode !== 'custom'
  const delegated = job?.delegate && inherits
  const text = instructionsOf(bot, roster.jobPresets)
  const model = modelsFor(roster.models).find(m => m.ref === job?.model && !m.needsKey)
  const permission = roster.permissions?.options?.find(p => p.value === job?.permission)
  const missing = inherits ? job.skills.filter(name => !bot.packs?.includes(name) && !bot.capabilities?.includes(name)) : []
  const [confirm, setConfirm] = useState('')
  const suggestModel = job?.model && !botEngineOf(bot) && bot.model !== job.model
  const suggestPermission = job?.permission && bot.permission !== job.permission
  return h('div', { className: 'bt-job-binding' },
    h(Row, { label: l('岗位预设', 'Role preset'), hint: l('在看板的「岗位管理」中统一编辑。', 'Edit shared prompts under Roles.') },
      h(JobSelect, { roster, bot, value: bot.jobId, disabled, onChange: jobId => {
        if (jobId === 'legacy') return
        const original = builtins.find(item => item.id === jobId)
        const mode = original && bot.instructions?.trim() === original.text ? 'inherit' : 'supplement'
        save({ jobId, jobMode: jobId ? mode : 'custom' })
      } })),
    job && h(Row, { label: l('提示词模式', 'Prompt mode'), hint: mode === 'inherit' ? l('个人说明已保留，暂不使用。', 'Personal notes are retained but inactive.') : undefined },
      h(SelectMenu, { label: l('提示词模式', 'Prompt mode'), value: mode, disabled, onChange: jobMode => save({ jobMode }),
        options: [option('supplement', l('岗位 + 个人补充', 'Role + personal notes')), option('inherit', l('仅使用岗位', 'Role only')), option('custom', l('独立自定义', 'Personal only'))] })),
    (job || text) && h('details', { className: 'bt-job-preview' }, h('summary', null, l('查看生效的岗位与个人说明', 'Preview effective role instructions')),
      h('div', null, text || l('暂无说明', 'No instructions')),
      delegated && h('small', null, l('担任群管理员时，另附派单与独立验收规则。', 'As group admin, delegate implementation and independent verification.'))),
    inherits && (suggestModel || suggestPermission || missing.length > 0) ? h('div', { className: 'bt-job-apply' },
      h('small', null, l('岗位建议 · 按需应用到此 Bot，不自动更改授权', 'Role defaults · Apply individually to this Bot')),
      suggestModel && button(l('应用模型 · ', 'Apply model · ') + (model?.name || job.model), () => save({ model: job.model }), disabled || !model),
      suggestPermission && button(
        (confirm === job.permission ? l('确认切换权限 · ', 'Confirm permission · ') : l('应用权限 · ', 'Apply permission · ')) + presetName(job.permission, roster.permissions),
        () => { if (confirm !== job.permission) setConfirm(job.permission); else { setConfirm(''); save({ permission: job.permission }) } }, disabled || !permission),
      missing.map(name => {
        const available = roster.capabilities?.some(item => item.name === name)
        return h('span', { key: name }, available
          ? button(l('加入能力清单 · ', 'Add to catalog · ') + name, () => run(actions.setBotCapability(bot.id, name, true, 'catalog')), disabled)
          : h('small', null, name + l(' · 请在 DSH 中确认技能可用', ' · Check skill availability in DSH')))
      })) : null)
}

function SkillPicker({ roster, actions, selected, add, disabled }) {
  const [result, set] = useState(null)
  const [bot, choose] = useState('')
  const [busy, wait] = useState(false)
  const [query, search] = useState('')
  const [limit, more] = useState(24)
  const [error, fail] = useState('')
  const scan = async id => {
    wait(true); choose(id); fail(''); more(24); set(null)
    try { set(await actions.roleSkills(id)) } catch (e) { fail(e.message) }
    finally { wait(false) }
  }
  const sources = new Map((result?.skills ?? []).map(item => [item.name, [...item.sources]]))
  for (const item of roster.capabilities ?? []) {
    if (!sources.has(item.name)) sources.set(item.name, [])
    sources.get(item.name).push(l('能力清单', 'Capabilities'))
  }
  const label = key => key === 'session' ? l('会话可用', 'Session') : key === 'manual' ? l('仅手动', 'Manual only') : key
  const items = [...sources.keys()].filter(name => !selected.includes(name) && name.toLowerCase().includes(query.trim().toLowerCase())).sort()
  return h('div', { className: 'bt-job-field' },
    h('div', { className: 'bt-job-users' },
      button(busy ? l('扫描中…', 'Scanning…') : l('扫描本地技能', 'Scan local skills'), () => scan(bot), busy || disabled),
      h(SelectMenu, { label: l('查询技能范围', 'Scan scope'), disabled: busy || disabled, value: bot, onChange: scan,
        options: [option('', l('本机目录', 'Local folders')), ...roster.bots.map(b => option(b.id, l('本机 + ', 'Local + ') + b.name))] })),
    error && h('small', { role: 'alert' }, error),
    result?.partial && h('small', null, l('部分目录或会话未能完整读取。', 'Some sources could not be read in full.')),
    (result || sources.size > 0) && h('input', { type: 'search', className: 'bt-input', value: query, disabled,
      placeholder: l('搜索技能，点击下方名称添加', 'Search and click a skill to add it'), onChange: e => { search(e.target.value); more(24) } }),
    h('div', { className: 'bt-skill-results' },
      items.slice(0, limit).map(name => h('button', { key: name, type: 'button', className: 'bt-board-btn', disabled: disabled || selected.length >= 64,
        onClick: () => add(name) }, h('span', null, '+ ', name), h('small', null, sources.get(name).map(label).join(' · ')))),
      items.length > limit && button(l('显示更多', 'Show more'), () => more(limit + 24), disabled)),
    result && !items.length && h('small', null, l('没有匹配的未选技能', 'No more matching skills')),
    result && h('small', null, l('目录名仅供参考。选择 Bot 可查会话技能，外部技能需先在 DSH 启用。', 'Folder names are suggestions. Choose a Bot to check its catalog. Enable external skills in DSH first.')))
}

export function Jobs({ roster, actions }) {
  const jobs = jobList(roster.jobPresets)
  const [base, setBase] = useState(() => asForm(jobs[0]))
  const [form, setForm] = useState(base)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(null)
  const disabled = busy || Boolean(roster.readOnly)
  const dirty = JSON.stringify(base) !== JSON.stringify(form)
  const builtin = builtins.find(j => j.id === form.id)
  const linked = members(roster, form.id)
  const affected = linked.filter(b => b.jobMode !== 'custom')
  const select = job => {
    const next = asForm(job)
    setBase(next); setForm(next); setPending(null); setMessage('')
  }
  const change = patch => { setForm({ ...form, ...patch }); setMessage(''); setPending(null) }
  const navigate = to => dirty ? setPending({ to }) : select(to)
  const draft = parse(form)
  const submit = async action => {
    setBusy(true); setMessage(''); setPending(null)
    try {
      const { id, version: resultVersion } = await actions.editJob({ action, id: form.id, version: form.version, draft })
      if (action === 'remove') select(jobs.find(job => job.id !== id))
      else select(action === 'reset' ? builtin : { ...draft, id, version: resultVersion })
      setMessage(l('已保存', 'Saved'))
    } catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }
  const common = { disabled, className: 'bt-input' }
  const field = (key, label, placeholder, rows, maxLength) => h('label', { className: 'bt-job-field' }, label,
    h(rows ? 'textarea' : 'input', { ...common, rows, value: form[key], placeholder, maxLength, onChange: e => change({ [key]: e.target.value }) }))
  const keep = option('', l('沿用 Bot 配置', 'Keep Bot settings'))
  const defaults = (key, label, options) => h('div', { className: 'bt-job-field' }, label, h(SelectMenu, {
    label, disabled, value: form[key], onChange: value => change({ [key]: value }),
    options: [keep, ...options, ...(form[key] && !options.some(o => o.value === form[key]) ? [option(form[key], form[key])] : [])],
  }))
  return h('div', { className: 'bt-jobs' },
    h('aside', null,
      h('div', { className: 'bt-board-line' }, h('strong', null, l('岗位预设', 'Role presets')), button(l('新建岗位', 'New role'), () => navigate(empty), disabled)),
      jobs.map(job => h('button', { type: 'button', key: job.id, className: 'bt-job-option', 'aria-pressed': job.id === form.id,
        disabled: busy, onClick: () => navigate(job) }, job.name, h('small', null, members(roster, job.id).length)))),
    h('section', { className: 'bt-board-box bt-job-editor' },
      h('div', { className: 'bt-board-line' }, h('strong', null, form.id ? base.name : l('新建岗位', 'New role')),
        button(l('复制为新岗位', 'Duplicate'), () => navigate({ ...draft, id: undefined, version: undefined, name: draft.name + l(' 副本', ' copy') }), disabled || !form.id)),
      h('div', { className: 'bt-job-users' },
        h('strong', null, l('跟随更新 ', 'Following ') + affected.length),
        affected.map(bot => h('span', { key: bot.id }, bot.name)),
        linked.filter(b => b.jobMode === 'custom').map(bot => h('small', { key: bot.id }, bot.name + l(' · 独立', ' · independent'))),
        !linked.length && h('small', null, l('在新建或编辑 Bot 时选择此岗位。', 'Choose this role when creating or editing a Bot.'))),
      field('name', l('岗位名称', 'Role name'), l('例如，自动化测试', 'Automation QA'), undefined, 40),
      field('text', l('岗位提示词', 'Role prompt'), l('职责、执行步骤、验收标准和例外情况', 'Responsibilities, workflow and acceptance criteria'), 8, 12000),
      field('skills', l('必用技能 · 每行一个名称', 'Required skills · one name per line'), l('可填公司技能名称。需提前在 DSH 中安装。', 'Enter skill names already installed in DSH.'), 2),
      h(SkillPicker, { roster, actions, disabled, selected: draft.skills,
        add: name => change({ skills: [...draft.skills, name].join('\n') }) }),
      h('small', null, l('技能要求会随提示词下发。模型、权限、能力清单由你在「编辑 Bot」中逐项应用。', 'Skills are requested in the prompt. Apply models, permissions and capabilities separately in Edit Bot.')),
      h('div', { className: 'bt-job-defaults' },
        defaults('model', l('建议模型', 'Suggested model'), modelsFor(roster.models).filter(m => !m.needsKey).map(m => option(m.ref, m.name || m.ref))),
        defaults('permission', l('建议权限', 'Suggested permissions'), (roster.permissions?.options ?? []).map(p => option(p.value, presetName(p.value, roster.permissions))))),
      h('div', { className: 'bt-board-line' }, l('担任群管理员时，要求派发实施与独立验证', 'Require delegation when serving as group admin'),
        h(Switch, { label: l('管理员派单', 'Admin delegation'), disabled, on: form.delegate, onChange: delegate => change({ delegate }) })),
      h('details', null, h('summary', null, l('预览岗位提示词', 'Preview role prompt')), h('div', { className: 'bt-job-output' }, jobPrompt(draft))),
      h('div', { className: 'bt-job-actions' },
        form.id && (builtin
          ? button(l('恢复内置预设', 'Reset to original'), () => setPending({ action: 'reset' }), disabled || (!dirty && !base.version))
          : button(l('删除岗位', 'Delete role'), () => setPending({ action: 'remove' }), disabled || linked.length > 0)),
        h('span', { role: 'status' }, message),
        button(l('撤销修改', 'Discard changes'), () => select(jobs.find(j => j.id === base.id) ?? empty), disabled || !dirty),
        button(l('保存岗位', 'Save role'), () => submit('save'), disabled || !dirty || !form.name.trim() || !form.text.trim(), true)),
      pending && h('div', { className: 'bt-job-actions' },
        pending.to ? l('放弃未保存的改动？', 'Discard unsaved edits?') : pending.action === 'reset' ? l('恢复后，跟随岗位的成员将使用内置提示词。', 'Reset the prompt for all followers?') : l('删除这个岗位？', 'Remove this role?'),
        button(l('取消', 'Cancel'), () => setPending(null)), button(l('确认', 'Confirm'), () => pending.to ? select(pending.to) : submit(pending.action), disabled, true))))
}
