// Local preview. This adapter never connects to the configured service or DSH.
// Public messages have an explicit wire shape. Drafts, private questions and
// local delivery decisions never enter the transport.
import { createSource } from './sources.js'

export const PANEL = 'ds-bot-native-colleagues'
const KEY = 'ds-bot.team-preview.v1'
const fact = '在「工作台 / 开发指南 / 查询接口」里，联调示例在同一页的「请求示例」。'
const uid = () => globalThis.crypto.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4))).join('-')
export const pending = chat => chat.messages.filter(m => m.state === 'pending' || m.state === 'generating')
export const byBot = (state, id) => state.profiles.find(p => p.botId === id) ?? { botId: id, endpoint: 'mock://team/inbox', share: true, sources: [], approved: false }

export function validEndpoint(value) {
  try {
    const url = new URL(value)
    return ['mock:', 'https:', 'http:'].includes(url.protocol) && Boolean(url.hostname)
      && !url.password && !url.username && !url.search && !url.hash
  } catch { return false }
}

export function mockTransport() {
  let receive
  return {
    subscribe(fn) { receive = fn; return () => { receive = null } },
    // The future service must accept an idempotent client ID and echo it in its receipt.
    send(message) { return { id: message.id, at: message.at } },
    simulate(message) { receive?.(message) },
  }
}

function thread(name, members, group = false) {
  return { id: uid(), name, members, group, auto: false, messages: [] }
}

function initial() {
  const lin = { name: '林澈', id: '1024' }
  const shen = { name: '沈岚', id: '1068' }
  const chats = [thread(lin.name, [lin]), thread(shen.name, [shen]), thread('工作台联调组', [lin, shen], true)]
  const add = (index, sender, body, kind, state) => {
    const c = chats[index]
    c.messages.push({ id: uid(), conversationId: c.id, senderId: sender.id, name: sender.name, body, kind, state, at: Date.now() })
  }
  add(0, lin, '早，今天可以联调吗？', 'human', 'answered')
  add(0, { id: 'self', name: '我' }, '可以，先走测试环境。', 'human', 'sent')
  add(0, lin, '接口文档和联调示例放在哪里了？', 'human', 'pending')
  add(1, shen, '我把评审记录放到项目空间了。', 'twin', 'seen')
  add(2, shen, '大家下午一起联调，先把需要的资料放到群里。', 'human', 'seen')
  add(2, lin, '@我的分身 能发一下联调示例的位置吗？', 'human', 'pending')
  return { chats, current: chats[0].id, botId: '', profiles: [], me: '周宁', employee: '1001', expanded: false }
}

export function createTeamPreview({ storage, transport = mockTransport(), delay = setTimeout, cancel = clearTimeout } = {}) {
  let data
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null')
    if (saved?.chats.some(c => c.id === saved.current) && Array.isArray(saved.profiles)) {
      for (const c of saved.chats) {
        for (const m of c.messages) if (m.state === 'generating') m.state = 'pending'
      }
      data = saved
    }
  } catch { /* A damaged preview cache cannot block the host. */ }
  data ??= initial()
  const source = createSource({ ...data })
  const jobs = new Map()
  const notes = new Map()
  const find = id => data.chats.find(c => c.id === id)
  let volatile = false
  const publish = () => {
    try {
      if (!storage) throw new Error('Storage unavailable')
      storage.setItem(KEY, JSON.stringify(data))
    } catch { volatile = true }
    source.set({ ...data, volatile })
  }
  const stop = m => {
    const job = jobs.get(m.id)
    if (job) { cancel(job.timer); jobs.delete(m.id) }
    if (m.state === 'generating') m.state = 'pending'
  }
  const pause = c => {
    c.auto = false
    c.messages.forEach(stop)
  }
  const send = (c, text, kind, target) => {
    const body = text.trim()
    if (!body) return
    const packet = { id: uid(), conversationId: c.id, senderId: 'self', kind, body, at: Date.now(),
      ...(kind === 'twin' ? { botId: data.botId } : {}), ...(target ? { replyTo: target.id } : {}) }
    const receipt = transport.send(packet)
    if (receipt?.id !== packet.id) return
    if (target) { stop(target); target.state = 'answered'; delete target.hint }
    c.messages.push({ ...packet, name: data.me, state: 'sent' })
    publish()
  }
  const respond = (c, m, auto) => {
    if (!m || m.state !== 'pending' || m.kind !== 'human') return
    const id = data.botId
    if (!byBot(data, id).share || !/文档|示例/.test(m.body) || /承诺|上线|审批|保证/.test(m.body)) {
      m.hint = '没有可分享的依据，请本人处理'
      publish()
      return
    }
    m.state = 'generating'
    delete m.hint
    const job = {}
    jobs.set(m.id, job)
    job.timer = delay(() => {
      if (jobs.get(m.id) !== job || m.state !== 'generating' || id !== data.botId) return
      if ((!auto || c.auto) && byBot(data, id).share) send(c, fact, 'twin', m)
      if (m.state === 'generating') { stop(m); publish() }
    }, auto ? 4000 : 750)
    publish()
  }
  const unsubscribe = transport.subscribe(packet => {
    const c = find(packet.conversationId)
    const sender = c?.members.find(member => member.id === packet.senderId)
    if (!sender || !packet.id || !['twin', 'human'].includes(packet.kind) || typeof packet.body !== 'string'
      || c.messages.some(m => m.id === packet.id)) return
    const addressed = !c.group || packet.mentions?.includes(data.botId || 'demo')
    const needsReply = packet.kind === 'human' && addressed
    const m = { id: packet.id, conversationId: c.id, name: sender.name, senderId: sender.id,
      kind: packet.kind, body: packet.body, at: packet.at, state: needsReply ? 'pending' : 'seen' }
    c.messages.push(m)
    if (c.auto && needsReply) respond(c, m, true)
    else publish()
  })
  function privateState(id) {
    const key = JSON.stringify([data.botId, id])
    if (!notes.has(key)) notes.set(key, { draft: '', question: '', local: [], reply: null })
    return notes.get(key)
  }
  return {
    ...source, privateState,
    open(id) { if (find(id)) { data.current = id; data.expanded = true; publish() } },
    expand(value) { data.expanded = value; publish() },
    add(name, members, group) {
      const c = thread(name, members, group)
      data.chats.push(c)
      this.open(c.id)
    },
    simulate(id, type) {
      const c = find(id)
      const mention = c.group && type === 'question'
      const body = type === 'twin' ? '收到，我会同步项目记录。'
        : type === 'ordinary' ? '我来整理今天的联调清单。'
          : type === 'promise' ? '这周五可以保证上线吗？'
            : (mention ? '@我的分身 ' : '') + '请发一下接口文档和联调示例。'
      transport.simulate({ id: uid(), conversationId: id, senderId: c.members[0].id, at: Date.now(),
        kind: type === 'twin' ? 'twin' : 'human', body, mentions: mention ? [data.botId || 'demo'] : [] })
    },
    automate(id, on) {
      const c = find(id)
      if (on) c.auto = true
      else pause(c)
      publish()
    },
    pauseAll() { data.chats.forEach(pause); publish() },
    answer(id, m) { respond(find(id), m, false) },
    take(id, m, ignore = false) {
      stop(m)
      if (ignore) { m.state = 'ignored'; delete m.hint }
      else privateState(id).reply = m.id
      publish()
    },
    human(id, text) {
      const c = find(id)
      const mem = privateState(id)
      const target = pending(c).find(m => m.id === mem.reply) ?? pending(c).at(-1)
      if (!text.trim()) return
      if (target) stop(target)
      mem.draft = ''
      mem.reply = null
      send(c, text, 'human', target)
    },
    ask(id, text) {
      const mem = privateState(id)
      if (!text.trim()) return
      mem.local.push({ question: text, body: /文档|示例/.test(text) ? fact : '排期还没有最终确认。建议先和负责人核对，再回复对方。' })
      mem.question = ''
      publish()
    },
    save(profile, me, employee) {
      if (!validEndpoint(profile.endpoint) || !me.trim() || !employee.trim()) return false
      if (data.botId !== profile.botId || !profile.share || data.employee !== employee) data.chats.forEach(pause)
      data.profiles = [...data.profiles.filter(p => p.botId !== profile.botId), { ...profile }]
      data.botId = profile.botId
      data.me = me.trim()
      data.employee = employee.trim()
      publish()
      return true
    },
    reset() {
      data.chats.forEach(pause)
      data = initial()
      notes.clear()
      publish()
    },
    dispose() { unsubscribe(); data.chats.forEach(pause); notes.clear() },
  }
}
