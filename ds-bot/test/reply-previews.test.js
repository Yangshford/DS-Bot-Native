import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, symlink, writeFile, rm, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { rememberPreviews, replyPreview } from '../src/host/reply-previews.js'
import { readReplyImage } from '../src/client/reply-image-reader.js'

const png = Buffer.from('89504e470d0a1a0a00', 'hex')
const fixture = async t => {
  const dir = await mkdtemp('/tmp/ds-bot-test-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  const home = join(dir, 'home')
  await mkdir(home)
  const path = join(dir, '本周 报告.png')
  await writeFile(path, png)
  const text = '![周报](<' + path + '>)'
  const event = { type: 'assistant/message', seq: 27, data: { message: { content: [{ type: 'text', text }] } } }
  const rt = { home, ctx: { sessionController: { page: async ({ address }) =>
    ({ records: address.sessionId === 'a' ? [{ event }] : [] }) } } }
  return { path, rt, text, event }
}

test('old previews require the exact persisted assistant message, path and session', { skip: process.platform !== 'linux' }, async t => {
  const { rt, path, event } = await fixture(t)
  assert.equal(await replyPreview(rt, 'b', 27, path), undefined)
  assert.equal(await replyPreview(rt, 'a', 28, path), undefined)
  assert.equal(await replyPreview(rt, 'a', 27, path + '.png'), undefined)
  event.type = 'user/message'
  assert.equal(await replyPreview(rt, 'a', 27, path), undefined)
  event.type = 'assistant/message'
  assert.deepEqual(await replyPreview(rt, 'a', 27, path), png)
  await unlink(path)
  assert.deepEqual(await replyPreview(rt, 'a', 27, path), png)
  assert.equal(await replyPreview(rt, 'b', 27, path), undefined)
})

test('temporary image capture skips links, invalid content and quoted examples', { skip: process.platform !== 'linux' }, async t => {
  const { rt, path, text } = await fixture(t)
  const link = path + '.png'
  await symlink(path, link)
  await rememberPreviews(rt, 'a', 12, text.replace(path, link))
  await rememberPreviews(rt, 'a', 11, '~~~\n' + text + '\n~~~')
  await rememberPreviews(rt, 'a', 10, text)
  await writeFile(path, 'not an image')
  await rememberPreviews(rt, 'a', 9, text)
  await unlink(path)
  assert.deepEqual(await replyPreview(rt, 'a', 10, path), png)
  for (const seq of [9, 11, 12]) assert.equal(await replyPreview(rt, 'a', seq, seq === 12 ? link : path), undefined)
})

test('session image reader assembles chunks, rejects mixed revisions and preserves file errors', async () => {
  const signal = new AbortController().signal
  const error = { code: 'workspace-file/not-found' }
  const files = { readBytes: async () => ({ ok: false, error }) }
  const read = rev => readReplyImage(files, async (_, body) => body.offset === undefined
    ? { rev: '1', done: false, nextOffset: 2, bytes: png.subarray(0, 2).toString('base64') }
    : { rev, done: true, bytes: png.subarray(2).toString('base64') }, 'a', '/tmp/file.png', signal, 27)
  assert.deepEqual(Buffer.from(await (await read('1')).arrayBuffer()), png)
  await assert.rejects(read('2'), err => err.code === error.code)
})
