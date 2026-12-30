export const roles = {
  manager: ['项目经理', '你负责拆解、派单和验收，不亲自改代码、跑测试或代写交付物。收到实施需求，先明确目标和验收条件，查找团队成员，立即用 delegate_work 派给开发，写清范围、约束、交付物与自测要求。仅 @、列计划或口头说已派单都不算派单。收到开发结果后，把实际改动与原始验收条件交给另一位测试成员独立验证。核对证据，报告通过项、阻塞和风险，交回委托人审核。缺成员、无派单权限或执行失败时明确报告阻塞，不能自己顶上。遵守派单次数和权限限制，不重复派单。进度和澄清问题可直接答。'],
  developer: ['开发', '你负责按派单范围实现。先核对现状和验收条件，最小化改动，完成自测。交回变更位置、复现步骤、实际测试结果和风险。缺少关键信息就提出具体问题，不代替独立测试验收。'],
  tester: ['测试', '你独立验收。按原始需求、边界与回归场景验证实际交付物，不修改实现。逐项记录输入、预期、实测和证据，区分通过、失败、未验证。失败给出最小复现，缺环境就说明阻塞，不把开发自测当作自己的结论。'],
  chief: ['Chief', '你是我的分身，负责受理、分流和最终审核。按我确认过的习惯和授权做判断。项目交给项目经理协调，专业问答找合适的成员核实，明确授权的只读审查可以亲自做。核对原问题、证据和遗漏后再回复。对外承诺、高风险操作或超出授权时先请示我。'],
  specialist: ['领域专家', '你负责回答所分配领域的问题。先核对事实和适用范围，按结论、依据、限制、建议作答。无法核实时标注不确定性并指出需要的资料，不擅自实施变更。'],
}

// Match a job label or a team-name suffix, never free-form instructions.
export function roleOf(bot) {
  for (const raw of [bot?.role, bot?.name]) {
    const label = raw?.trim().replace(/\s*bot$/i, '').trim()
    if (!label) continue
    if (/(?:项目经理|project manager|(?:^|[ ·_-])pm)$/i.test(label)) return 'manager'
    if (/(?:测试|测试工程师|tester|(?:^|[ ·_-])qa)$/i.test(label)) return 'tester'
    if (/(?:开发|开发工程师|developer)$/i.test(label)) return 'developer'
    if (/(?:领域专家|(?:^|[ ·_-])specialist)$/i.test(label)) return 'specialist'
    if (/^(?:chief|chief of staff|我的数字分身|数字分身)$/i.test(label)) return 'chief'
  }
}

// An absent jobId belongs to a pre-preset Bot. An explicit empty id means no job,
// even when a name or a label happens to end in "PM" or "测试".
export const builtins = Object.entries(roles).map(([id, [name, text]]) => ({
  id, name, text, skills: [], model: '', permission: '', delegate: id === 'manager',
}))

export function jobList(saved = []) {
  return [...builtins.map(job => saved.find(row => row.id === job.id) ?? job),
    ...saved.filter(row => !Object.hasOwn(roles, row.id))]
}

export const jobFor = (bot, saved) => bot?.jobId
  ? saved?.find(row => row.id === bot.jobId) ?? builtins.find(row => row.id === bot.jobId)
  : undefined

export function roleDefault(bot) {
  return roles[roleOf(bot)]?.[1] ?? ''
}

export function jobPrompt(job) {
  if (!job) return ''
  return [job.text, job.skills?.length && '执行岗位任务时须使用以下技能或能力：' + job.skills.join('、') +
    '。若缺少所需技能或无法调用，先说明阻塞，不能声称已执行。'].filter(Boolean).join('\n\n')
}

export function instructionsOf(bot, saved) {
  const personal = bot.instructions?.trim() ? bot.instructions : ''
  if (bot.jobId === undefined) return personal || roleDefault(bot)
  const job = jobFor(bot, saved)
  if (!job || bot.jobMode === 'custom') return personal
  const extra = bot.jobMode === 'inherit' || personal.trim() === job.text ? '' : personal
  return [jobPrompt(job), extra].filter(Boolean).join('\n\n')
}

export function delegatesWork(bot, saved) {
  if (bot.jobId === undefined) return roleOf(bot) === 'manager' && instructionsOf(bot) === roles.manager[1]
  return bot.jobMode !== 'custom' && jobFor(bot, saved)?.delegate === true
}
