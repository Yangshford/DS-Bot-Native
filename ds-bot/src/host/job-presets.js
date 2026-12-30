import { randomUUID } from 'node:crypto'
import { jobList, roles } from '../shared/native-roles.js'

const clean = (value, limit) => {
  if (typeof value !== 'string' || value.length > limit) throw Error('Invalid role preset field')
  return value.trim()
}

export function jobAssignment(state, patch, bot) {
  const jobId = patch.jobId === undefined ? bot?.jobId : patch.jobId
  if (typeof jobId !== 'string' || (jobId && !jobList(state.jobPresets).some(job => job.id === jobId))) {
    throw Error('Unknown role preset')
  }
  const jobMode = patch.jobMode === undefined ? (bot?.jobId === jobId ? bot.jobMode : undefined) ?? 'supplement' : patch.jobMode
  if (!['supplement', 'inherit', 'custom'].includes(jobMode)) throw Error('Unknown role mode')
  return { jobId, jobMode: jobId ? jobMode : 'custom' }
}

// The local settings channel is the only writer. Bindings use stable ids, so a
// rename never rewrites personal notes or turns an ordinary Bot into a Main Bot.
export async function editJob(rt, { action, id, draft, version }) {
  const state = rt.state
  const previous = state.jobPresets ?? []
  const jobs = jobList(previous)
  const current = jobs.find(job => job.id === id)
  if (id !== undefined && !current) throw Error('Unknown role preset')
  if ((current?.version ?? '') !== (version ?? '')) throw Error('岗位已更新，请刷新后再编辑。')
  const next = previous.filter(job => job.id !== id)
  const builtin = Object.hasOwn(roles, id)
  if (action === 'remove') {
    if (!current || builtin) throw Error('Cannot remove a built-in role')
    if (Object.values(state.bots).some(bot => bot.jobId === id)) throw Error('请先解除所有 Bot 的岗位关联。')
  } else if (action === 'reset') {
    if (!builtin) throw Error('Unknown built-in role')
  } else if (action === 'save') {
    const name = clean(draft?.name, 40)
    const text = clean(draft.text, 12000)
    if (!name || !text || /[\r\n]/.test(name)) throw Error('请输入岗位名称和提示词。')
    if (jobs.some(job => job.id !== id && job.name.toLowerCase() === name.toLowerCase())) throw Error('岗位名称重复。')
    if (!id && jobs.length >= 100) throw Error('Maximum number of roles reached')
    if (!Array.isArray(draft.skills) || draft.skills.length > 64) throw Error('Invalid skill list')
    const skills = [...new Set(draft.skills.map(s => clean(s, 128)).filter(Boolean))]
    const permission = clean(draft.permission ?? '', 100)
    const model = clean(draft.model ?? '', 512)
    id = current?.id ?? randomUUID()
    next.push({ id, name, text, skills, model, permission, delegate: draft.delegate === true, version: randomUUID() })
  } else throw Error('Unknown role action')
  state.jobPresets = next
  try { await rt.save({ required: true }) } catch (error) {
    if (state.jobPresets === next) state.jobPresets = previous
    throw error
  }
  return { id, version: next.find(row => row.id === id)?.version }
}
