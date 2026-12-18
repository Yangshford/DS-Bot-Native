// Use the Bot service's existing authenticated image transport, including its
// chunk protocol. A stale revision must never mix bytes from different files.
async function hostImage(call, request, signal) {
  const parts = []
  let offset = 0
  let version
  for (;;) {
    const response = await call('markdown-image', { ...request, chunkable: true,
      ...(offset ? { offset, version } : {}) }, signal)
    if (version && response.rev !== version) throw new Error('Image changed')
    version = response.rev
    const raw = atob(response.bytes)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    parts.push(bytes)
    offset += bytes.length
    if (!bytes.length || offset > 32 * 1024 * 1024) throw new Error('Invalid image size')
    if (response.done !== false) return new Blob(parts, { type: response.mime })
    if (response.nextOffset !== offset || !version) throw new Error('Invalid image chunk')
  }
}

export async function readReplyImage(files, call, sessionId, path, signal, replySeq, botId) {
  const request = { sessionId, path, replySeq, botId }
  const temporary = path.startsWith('/tmp/') && Number.isSafeInteger(replySeq)
  if (temporary) {
    try { return await hostImage(call, request, signal) } catch (error) {
      if (signal.aborted) throw error
    }
  }
  try {
    const result = await files.readBytes(sessionId, path, {}, signal)
    if (!result.ok) throw result.error
    return new Blob([result.value.data])
  } catch (error) {
    if (signal.aborted || temporary) throw error
    try { return await hostImage(call, request, signal) } catch { throw error }
  }
}
