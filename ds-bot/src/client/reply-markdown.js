import { createElement as h, useEffect, useRef, useState } from 'react'
import { MarkdownText, writeClipboard } from './dsh-primitives.js'
import { fileReferences } from './reply-files.js'
import { t } from './i18n.js'

// Keep the native Markdown tree (lists, tables, code and the image lightbox).
// Only a failed local file-route image may fall back to the session file API.
function failureText(code) {
  if (/not-found|ENOENT/i.test(code)) return t('Image file missing on the DSH host')
  if (/forbidden|outside-workspace|denied|EACCES|EPERM/i.test(code)) return t('Image access denied')
  if (/too-large/i.test(code)) return t('That image is too large')
  if (code === 'decode') return t('Image could not be decoded or displayed')
  return t('Image read failed')
}

export function ReplyMarkdown({ readImage, replySeq, ...props }) {
  if (!readImage || props.streaming || !props.sessionId || !props.text.includes('![')) return h(MarkdownText, props)
  return h(LocalImages, { key: props.sessionId + ':' + replySeq + ':' + props.text, readImage, replySeq, ...props })
}

function LocalImages({ readImage, replySeq, ...props }) {
  const [files] = useState(() => fileReferences(props.text, { images: true }).filter(f => f.kind === 'image'))
  const [sources, setSources] = useState(new Map())
  const pending = useRef(new Map())
  useEffect(() => {
    const jobs = pending.current
    return () => {
      for (const job of jobs.values()) {
        job.controller.abort()
        if (job.url) URL.revokeObjectURL(job.url)
      }
      jobs.clear()
    }
  }, [])
  const update = (path, value) => setSources(prev => new Map(prev).set(path, value))
  const load = async file => {
    if (pending.current.has(file.path)) return
    const controller = new AbortController()
    const job = { controller }
    pending.current.set(file.path, job)
    try {
      const bytes = await readImage(props.sessionId, file.path, controller.signal, replySeq, props.botId)
      if (controller.signal.aborted) return
      const ext = file.name.split('.').pop().toLowerCase()
      const blob = bytes.slice(0, bytes.size, 'image/' + (ext === 'jpg' ? 'jpeg' : ext))
      // Some desktop webviews refuse blob: resources. Use an inline raster
      // source for ordinary previews and avoid base64 copies for large files.
      if (blob.size <= 8 * 1024 * 1024) {
        const reader = new FileReader()
        reader.onload = () => { if (!controller.signal.aborted) update(file.path, reader.result) }
        reader.onerror = () => { if (!controller.signal.aborted) update(file.path, null) }
        controller.signal.addEventListener('abort', () => reader.abort(), { once: true })
        reader.readAsDataURL(blob)
      } else {
        job.url = URL.createObjectURL(blob)
        update(file.path, job.url)
      }
    } catch (error) {
      job.error = error?.code
      if (!controller.signal.aborted) update(file.path, null)
    }
  }
  const onErrorCapture = e => {
    if (e.target.tagName !== 'IMG') return
    const src = e.target.src
    if (/^(blob:|data:)/.test(src)) {
      for (const [path, value] of sources) {
        if (value !== src) continue
        const job = pending.current.get(path)
        if (job) job.error = 'decode'
        update(path, null)
      }
      return
    }
    const url = new URL(src, document.baseURI)
    if (!url.pathname.endsWith('/api/file') || url.host !== new URL(document.baseURI).host) return
    const path = url.searchParams.get('path')?.replace(/\\/g, '/')
    if (!path) return
    const match = files.find(f => f.path === path) ?? files.find(f =>
      !/^(?:\/|[a-z]:\/)/i.test(f.path) && path.endsWith('/' + f.path.replace(/^(\.{1,2}\/)+/, '')))
    if (match) void load(match)
  }
  let text = props.text
  const urls = new Map()
  const failed = new Map()
  for (let i = files.length - 1; i >= 0; i--) {
    const file = files[i]
    const url = sources.get(file.path)
    if (url === undefined) continue
    if (url === null) {
      failed.set(file.path, file)
      continue
    }
    const id = 'bot-preview:' + i
    urls.set(id, url)
    text = text.slice(0, file.start) + '![' + file.alt + '](' + id + ')' + text.slice(file.end)
  }
  return h('div', { style: { display: 'contents' }, onErrorCapture },
    h(MarkdownText, { ...props, text, pathImages: { resolve: id => urls.get(id) } }),
    [...failed.values()].map(file => h('div', { key: file.path, role: 'status', style: { overflowWrap: 'anywhere' } },
      h('small', null, failureText(pending.current.get(file.path)?.error ?? '') + ' · ', file.path),
      h('button', { type: 'button', onClick: () => writeClipboard(file.path) }, t('Copy path')),
      h('button', {
      type: 'button', title: file.path,
      onClick: () => {
        const job = pending.current.get(file.path)
        if (job?.url) URL.revokeObjectURL(job.url)
        pending.current.delete(file.path)
        void load(file)
      },
    }, t('Retry')))))
}
