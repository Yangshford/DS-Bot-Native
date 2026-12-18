import { createElement as h, useEffect, useRef, useState } from 'react'
import { MarkdownText } from './dsh-primitives.js'
import { fileReferences } from './reply-files.js'
import { t } from './i18n.js'

// Keep the native Markdown tree (lists, tables, code and the image lightbox).
// Only a failed local file-route image may fall back to the session file API.
export function ReplyMarkdown({ readImage, ...props }) {
  if (!readImage || props.streaming || !props.sessionId || !props.text.includes('![')) return h(MarkdownText, props)
  return h(LocalImages, { key: props.sessionId + ':' + props.text, readImage, ...props })
}

function LocalImages({ readImage, ...props }) {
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
      const bytes = await readImage(props.sessionId, file.path, controller.signal)
      if (controller.signal.aborted) return
      const ext = file.name.split('.').pop().toLowerCase()
      job.url = URL.createObjectURL(new Blob([bytes], { type: 'image/' + (ext === 'jpg' ? 'jpeg' : ext) }))
      update(file.path, job.url)
    } catch {
      if (!controller.signal.aborted) update(file.path, null)
    }
  }
  const onErrorCapture = e => {
    if (e.target.tagName !== 'IMG') return
    const url = new URL(e.target.src, document.baseURI)
    if (url.protocol === 'blob:') {
      for (const [path, src] of sources) if (src === url.href) update(path, null)
      return
    }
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
    [...failed.values()].map(file => h('button', {
      key: file.path, type: 'button', title: file.path,
      onClick: () => {
        const job = pending.current.get(file.path)
        if (job?.url) URL.revokeObjectURL(job.url)
        pending.current.delete(file.path)
        void load(file)
      },
    }, t('Retry') + ' · ' + file.name)))
}
