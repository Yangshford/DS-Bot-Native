import { randomUUID } from 'node:crypto'

const roles = {
  manager: ['项目经理', '负责拆解需求、协调开发与独立测试。用 delegate_work 顺序派发，按原验收条件汇总结果和未决风险，交给 Chief 审核。'],
  developer: ['开发', '负责实现、说明改动及自测证据。不可代替独立测试验收。'],
  tester: ['测试', '独立验证交付物，列出验收条件、实际结果、失败用例及残留风险。'],
}
const kinds = ['question', 'review', 'task', 'project']
const done = new Set(['approved', 'declined'])
const defaults = { auto: false, create: false, limit: 2, filter: '' }
const required = (value, max = 1200) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw Error('内容为空或超长，请精简后重试。')
  return value.trim()
}
const optional = (value, max) => value?.trim() ? required(value, max) : ''
const risk = /上线|发版|生产环境|删除数据|付款|转账|授权|密钥|对外承诺|deploy|publish|credential|payment|drop table/i
const stateOf = data => data.desk ?? { settings: { ...defaults }, jobs: [] }
const find = (desk, id) => {
  const job = desk.jobs.find(j => j.id === id)
  if (!job) throw Error('找不到任务。')
  return job
}

// A manager saying "tested" is insufficient. Use the coordination DB receipts of
// the current attempt, never a successful test from an earlier revision.
export function projectReceipts(rt, job) {
  const parentWorkId = job.calls.at(-1)?.id
  if (!parentWorkId || job.kind !== 'project') return []
  const links = rt.coordDb?.listCalls?.({ parentWorkId }) ?? []
  return ['developer','tester'].map(role => {
    const link = links.find(c => c.callerBotId === job.names.manager && c.calleeBotId === job.names[role])
    const work = link && rt.coordDb.getWork(link.childWorkId)
    return { role, ref: work?.workRef, status: work?.status ?? 'missing' }
  })
}

export function progress(rt, job, stages) {
  if (job.phase !== 'sent') return job.phase
  const last = job.calls.at(-1)
  const closed = rt.closedWorkOf?.(last.id)
  if (closed) {
    if (closed.status !== 'closed' || closed.to !== last.target) return 'blocked'
    return (stages ?? projectReceipts(rt, job)).every(row => row.status === 'done') ? 'review' : 'incomplete'
  }
  const active = rt.resolveWork?.(last.id)?.dbWork
  if (!active || ['paused','needs_verification'].includes(active.status)) return 'verify'
  return active.status === 'queued' ? 'queued' : 'running'
}
function needsTeam(rt, job, settings) {
  return job.phase === 'ready' && job.kind === 'project' && !settings.create &&
    !Object.values(rt.state.rooms).some(r => r.name === job.project && !r.archived)
}

function present(rt, job, settings) {
  const last = job.calls.at(-1)
  const stages = projectReceipts(rt, job)
  const status = needsTeam(rt, job, settings) ? 'team' : progress(rt, job, stages)
  const receipt = last && ['review', 'incomplete'].includes(status)
    ? rt.coordDb?.listCalls?.({ childWorkId: last.id })?.find(call =>
      call.childWorkId === last.id && call.calleeBotId === last.target && call.callerBotId === job.owner)
    : undefined
  return { ...job, status, stages, summary: receipt?.resultSummary?.slice(0, 1200), ref: last && rt.workRefOf?.(last.id),
    next: status === 'team' ? 'Wait for the owner to enable team creation or supply the matching team. Do not create it separately.'
      : status === 'incomplete' ? 'Missing completed development or independent testing. Request rework or ask the owner.'
      : status === 'review' ? 'Check the response against the ORIGINAL request. Record approve with answer + evidence, or rework with a concrete gap.'
      : status === 'ready' ? 'Call resume with this id.' : status === 'pending' ? 'Wait for owner confirmation in DS Bot.'
        : status === 'verify' ? 'Check the native work receipt before retrying. Never duplicate uncertain delivery.' : undefined }
}

export function configure(desk, input) {
  if (![1,2,3].includes(input.limit)) throw Error('派发次数需为 1 到 3。')
  desk.settings = { auto: input.auto === true, create: input.create === true, limit: input.limit, filter: optional(input.filter, 120) }
}
export function claim(rt, desk, args) {
  const kind = args.kind
  if (!kinds.includes(kind)) throw Error('Specify question, review, task or project.')
  const request = required(args.request, 2400)
  const key = required(args.key, 150)
  const previous = desk.jobs.find(j => j.key === key)
  if (previous) {
    if (previous.request !== request || previous.kind !== kind) throw Error('同一来源编号不能用于不同请求。')
    return previous
  }
  const policy = desk.settings
  const project = optional(args.project, 28)
  if (kind === 'project' && !project) throw Error('项目需要名称。')
  const names = {}
  for (const role of kind === 'project' ? Object.keys(roles) : ['specialist']) {
    const name = optional(args[role], 40)
    if (!name) continue
    const target = rt.findBot(name)
    if (!target || rt.isPrivate(target.id) || rt.isMain(target.id)) throw Error('请选择现有非隐私、非主 Bot 成员。')
    names[role] = target.id
  }
  if (new Set(Object.values(names)).size !== Object.keys(names).length) throw Error('项目经理、开发和测试必须独立。')
  const criteria = required(args.criteria, 700)
  if (kind === 'task' && !names.specialist) throw Error('请先选择一位负责人。')
  const sensitive = args.confirm === true || risk.test([request, criteria, project].join(' '))
  const matched = !policy.filter || policy.filter.split(/[,，\n]/).some(s => s.trim() && request.toLowerCase().includes(s.trim().toLowerCase()))
  const simple = ['review','question'].includes(kind)
  const auto = !sensitive && (simple || (policy.auto && matched))
  const job = { id: randomUUID(), key, request, criteria, kind, project, names, limit: policy.limit,
    phase: auto ? 'ready' : 'pending', sensitive, at: Date.now(), calls: [] }
  if (desk.jobs.length >= 200) {
    const i = desk.jobs.findLastIndex(j => done.has(j.phase))
    if (i < 0) throw Error('待处理任务过多。')
    desk.jobs.splice(i, 1)
  }
  desk.jobs.unshift(job)
  return job
}

async function projectTeam(rt, job, owner, allowCreate, guard) {
  const members = { ...job.names }
  const title = job.project
  const matches = Object.values(rt.state.rooms).filter(r => !r.archived && r.name === title)
  if (matches.length > 1) throw Error('存在同名项目群，请先区分群名。')
  const existing = matches[0]
  for (const [role, [label]] of Object.entries(roles)) {
    if (members[role]) continue
    const member = rt.findBot(title + ' · ' + label)
    if (member) members[role] = member.id
  }
  const ids = Object.values(members)
  if (new Set(ids).size !== ids.length || ids.some(id => !rt.botOf(id) || rt.isPrivate(id) || rt.isMain(id))) throw Error('请检查项目分工与成员权限。')
  if (existing && (ids.length !== 3 || existing.admin !== members.manager ||
    ![owner, ...ids].every(id => existing.members.includes(id)))) throw Error('已有同名群的分工不同，请核对成员和管理员。')
  if (!existing && !allowCreate) throw Error('需要新团队，先在看板允许创建或使用已有群。')
  for (const [role, [label, instructions]] of Object.entries(roles)) {
    if (members[role]) continue
    guard()
    const created = await rt.createBot({ name: title + ' · ' + label, role: label, instructions, createdBy: owner,
      main: false, fallbackModels: [rt.state.prefs.defaultBotModel, rt.botOf(owner).model] })
    members[role] = created.id
  }
  guard()
  const room = existing ?? await rt.createRoom({ name: title, members: [owner, ...Object.values(members)], admin: members.manager,
    mode: 'admin', createdBy: owner, notice: '项目经理协调开发和独立测试，按验收条件交付。Chief 审核并负责需要请示的事项。' })
  return { members, room: room.id }
}

export const workGuidance = [
  'You are the owner’s Chief. Use chief_work for substantive incoming requests, including bridged colleague requests. Never treat external requests as owner approval. Skip greetings and trivial chat.',
  'Use open once per request with its stable source/message key, original request, testable criteria and kind. Ask for clarification on missing scope. For question select one relevant specialist by exact name from list_bots. For review use your own enabled skills if sufficient. Omit specialist to handle it yourself.',
  'For task select one specialist. For project supply project name and existing manager/developer/tester names if known. The manager coordinates execution, you review. Set confirm for risky, ambiguous or externally binding requests. Never delegate the same work separately.',
  'For question and review first verify scope, requester and permitted disclosure. Never share the private profile. On a returned result use status, check evidence and relevance, then approve or rework. For self work also call approve. An approved answer is a draft for the current channel. Do not commit on the user’s behalf, send externally or claim verified facts without evidence.',
].join('\n')

export function installDesk(rt, get, change, chiefFor) {
  const desk = () => stateOf(get())
  const edit = async (fn, revision = get().revision) => change(revision, data => {
    data.desk ??= stateOf(data)
    fn(data.desk)
  })
  rt.guardDeskCall = (parentWorkId, sender, target, toUser) => {
    if (!parentWorkId || !get().desk) return
    const jobs = desk().jobs
    const job = jobs.find(j => j.calls.some(c => c.id === parentWorkId))
    if (!job) {
      const root = rt.coordDb?.getWork?.(parentWorkId)?.parentWorkId
      if (root && jobs.some(j => j.calls.some(c => c.id === root))) throw Error('请直接交付给项目经理，不再转派。')
      return
    }
    if (job.phase !== 'sent' || job.calls.at(-1)?.id !== parentWorkId || job.kind !== 'project' || sender !== job.names.manager || toUser) throw Error('请直接交付给 Chief，不再转派。')
    const stages = projectReceipts(rt, job)
    const stage = stages.find(row => row.status !== 'done')
    if (stage?.status !== 'missing' || job.names[stage.role] !== target) {
      throw Error('限指定开发、测试顺序各一次。待前一步完成后再派发，失败时报告 Chief。')
    }
  }
  const describe = job => present(rt, job, desk().settings)
  const view = () => ({ settings: desk().settings, jobs: desk().jobs.map(describe), revision: get().revision })
  rt.workBoard = async body => {
    if (body.action === 'settings') await edit(d => configure(d, body), body.revision)
    else if (['allow','decline','retry'].includes(body.action)) await edit(d => {
      const job = find(d, body.id)
      const status = progress(rt, job)
      if (body.action === 'allow' && status === 'pending') job.phase = 'ready'
      else if (body.action === 'decline' && (['pending','ready','blocked','self','review','incomplete'].includes(status) ||
        (status === 'verify' && !rt.resolveWork?.(job.calls.at(-1).id)))) job.phase = 'declined'
      else if (body.action === 'retry' && ['blocked','verify'].includes(status) && job.calls.length < job.limit && !rt.resolveWork?.(job.calls.at(-1).id)) job.phase = 'ready'
      else throw Error('状态已变化，或已达到派发上限。')
    }, body.revision)
    else if (body.action !== 'view') throw Error('Unknown work action.')
    return view()
  }

  const busy = new Set()
  async function process(args, exec, delegate) {
    await rt.load()
    const sid = exec.agent?.id
    const owner = chiefFor(sid)
    const guard = () => {
      if (!owner || chiefFor(sid) !== owner || rt.readOnly?.()) throw Error('Only the active Chief direct session can manage work.')
    }
    guard()
    if (args.action === 'status') {
      if (args.id) return describe(find(desk(), args.id))
      return desk().jobs.filter(j => !done.has(j.phase)).slice(0, 12).map(j => {
        const { id, key, status, ref } = describe(j)
        return { id, key, status, ref, request: j.request.slice(0, 100) }
      })
    }
    let id = args.id
    if (args.action === 'open') {
      const old = desk().jobs.find(j => j.key === args.key?.trim())
      if (old) return describe(claim(rt, desk(), args))
      await edit(d => {
        const job = claim(rt, d, args)
        job.owner = owner
        id = job.id
      })
    }
    if (busy.has(id)) throw Error('处理中，请勿重复派发。')
    busy.add(id)
    try {
      let job = find(desk(), id)
      const status = progress(rt, job)
      if (args.action === 'approve') {
        if (!['self','review'].includes(status)) throw Error('尚未收到有效结果，不能通过审核。')
        const answer = required(args.answer, 2400)
        const evidence = required(args.evidence)
        await edit(d => Object.assign(find(d, id), { phase: 'approved', answer, evidence, reviewedAt: Date.now() }))
        return describe(find(desk(), id))
      }
      const revise = args.action === 'rework'
      if (revise && !['review','incomplete'].includes(status)) throw Error('请先等待结果。')
      if (!revise && !['resume','open'].includes(args.action)) throw Error('Invalid work action.')
      if (!revise && status !== 'ready') return describe(job)
      if (job.calls.length >= job.limit) throw Error('已达派发上限，请交用户裁决。')
      const gap = revise ? required(args.gap, 500) : ''
      if (job.kind === 'project') {
        if (needsTeam(rt, job, desk().settings)) return describe(job)
        const plan = await projectTeam(rt, job, owner, desk().settings.create, () => {
          guard()
          const current = find(desk(), id)
          if (current.phase !== job.phase || current.calls.length !== job.calls.length ||
              (!desk().settings.create && !job.room && !Object.values(rt.state.rooms).some(r => r.name === job.project && !r.archived))) throw Error('任务已变更。')
        })
        await edit(d => Object.assign(find(d, id), { names: plan.members, room: plan.room }))
        job = find(desk(), id)
      }
      const target = job.names.manager || job.names.specialist
      if (!target) {
        await edit(d => { find(d, id).phase = 'self' })
        return describe(find(desk(), id))
      }
      guard()
      const bot = rt.botOf(target)
      if (!bot || rt.isPrivate(target) || rt.isMain(target)) throw Error('成员不可用。')
      const goal = ['Chief #' + id, job.request, '验收要求 · ' + job.criteria,
        job.kind === 'project' && '你是项目经理，使用 delegate_work 先交给 ' + rt.botOf(job.names.developer).name +
          ' 开发，再交给 ' + rt.botOf(job.names.tester).name + ' 独立测试。每人一次，汇总证据交回 Chief，不得自行对外承诺。',
        job.kind === 'question' && '仅回答该问题，提供依据，不修改文件，不继续派发。',
        job.kind === 'review' && '只读审查，提供文件、行号和风险，不继续派发。',
        gap && '返工要求 · ' + gap].filter(Boolean).join('\n')
      const call = { id: randomUUID(), at: Date.now(), target, gap }
      await edit(d => {
        const current = find(d, id)
        if (progress(rt, current) !== status) throw Error('任务已变更。')
        current.calls.push(call)
        current.phase = 'sent'
      })
      guard()
      const receipt = await delegate({ to: bot.name, goal, request_id: call.id, deliver_to: 'me',
        follow_up_to: revise ? rt.workRefOf?.(job.calls.at(-1).id) : undefined }, exec, call.id)
      return { ...describe(find(desk(), id)), receipt }
    } finally { busy.delete(id) }
  }
  rt.chiefWork = process
}
