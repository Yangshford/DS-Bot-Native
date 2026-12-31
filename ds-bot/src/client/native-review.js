// Read only the sessions selected in this window, in bounded pages. Never
// persist conversation text or send review material to a model.
export function reviewSources(list, roster) {
  const ids = new Set([...list.ids, ...Object.keys(roster.byId), ...Object.keys(roster.roomsById)])
  // Private member work must never be scanned as an ordinary shared chat.
  const hidden = new Set((roster.rooms ?? []).flatMap(room => [
    ...(room.parts ?? []), ...Object.values(room.memberSessions ?? {}), ...Object.values(room.memberParts ?? {}).flat(),
  ]))
  const sources = []
  for (const id of ids) {
    const session = list.byId[id]
    const bot = roster.byId[id]
    const room = roster.roomsById[id]
    if ((!room && hidden.has(id)) || !id || id === 'undefined' || id === 'null' || session?.blank || session?.parentSession || session?.origin === 'subagent') continue
    const owner = room || bot
    if (!owner && !session) continue
    const title = session?.title || session?.name || session?.header?.title
    sources.push({ id, title: title || owner?.name || id, scope: room ? 'group' : bot ? 'own' : 'team',
      owner: owner?.id, name: owner?.name, time: session?.updatedAt ?? session?.createdAt ?? 0 })
  }
  return sources.sort((a, b) => b.time - a.time)
}

const preference = /以后|今后|每次|一律|默认|请记住|记得|我习惯|我喜欢|我希望|不要再|优先使用|统一用|始终|务必|请勿|必须|尽量|\b(?:always|never|by default|from now on|remember to|i prefer|every time)\b/i
const sensitive = /(?:password|bearer|secret|token|api[ _-]?key|密码|密钥|令牌|验证码|身份证|PRIVATE KEY|https?:\/\/|sk-[\w-]{12,}|[\w.+-]+@[\w.-]+\.[a-z]+|\d{10,})/i

export function suggestions(event, from, until) {
  if (event?.type !== 'user/message' || event.data?.source?.kind !== 'user') return []
  const raw = event.time ?? event.timestamp
  const time = typeof raw === 'number' ? (raw < 1e11 ? raw * 1000 : raw) : Date.parse(raw)
  if (!(time >= from && time < until)) return []
  const content = event.data.content
  const texts = typeof content === 'string' ? [content] : Array.isArray(content)
    ? content.filter(p => p?.type === 'text' && !p.synthetic).map(p => p.text ?? p.data?.text) : []
  return texts.flatMap(text => {
    if (typeof text !== 'string' || sensitive.test(text) || text.length > 8000) return []
    return text.replace(/```[\s\S]*?(?:```|$)/g, '').split(/[。！？\n]/).map(line => line.trim())
      .filter(line => line.length >= 5 && line.length <= 220 && preference.test(line) && !/^[<>#]|[?？]$/.test(line))
  })
}

export async function scanWeek({ sources, from, until, read, signal, progress }) {
  const items = new Map()
  let skipped = 0, done = 0
  for (const source of sources) {
    let beforeSeq
    try {
      do {
        signal.throwIfAborted()
        const page = await read({ sessionId: source.id, maxMessages: 60, beforeSeq }, signal)
        signal.throwIfAborted()
        const records = page.records
        for (const { event } of records) {
          for (const text of suggestions(event, from, until)) {
            const key = JSON.stringify([source.scope, source.owner, text])
            if (!items.has(key)) items.set(key, { source, text, key })
          }
        }
        if (!page.hasMore) break
        const oldest = records[0]?.event
        if (!Number.isSafeInteger(oldest?.seq) || oldest.seq >= beforeSeq) throw new Error('Invalid page')
        if (typeof oldest.time === 'number' && oldest.time > 1e11 && oldest.time < from) break
        beforeSeq = oldest.seq
      } while (beforeSeq > 0)
    } catch (error) {
      if (signal.aborted) throw error
      skipped++
    }
    progress(++done)
  }
  return { items: [...items.values()], skipped }
}

export async function decisionKey(item) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(item.key))
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('')
}

// Only mount pointer handlers for the current card. No React updates per pixel.
export function swipeChoice(x, y, width) {
  if (Math.abs(x) < Math.max(48, Math.min(88, width * 0.2)) || Math.abs(x) < Math.abs(y) * 1.4) return ''
  return x > 0 ? 'keep' : 'dismiss'
}
