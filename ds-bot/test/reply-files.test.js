import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileReferences, linkReplyFiles } from '../src/client/reply-files.js'

test('recognizes reports and previews without reading paths or treating shell examples as files', () => {
  const text = '周报：`/home/demo/文档/周报/20261214.xlsx`，预览图：/home/demo/图.png。\n`./工作区/第 1 次 (确认).md`\n`C:\\work\\设计.txt`'
  assert.deepEqual(fileReferences(text).map(f => f.name), ['20261214.xlsx', '图.png', '第 1 次 (确认).md', '设计.txt'])
  assert.deepEqual(fileReferences(text).map(f => text.slice(f.start, f.end))[1], '/home/demo/图.png')
  const skip = [
    '`workspace-write` `/home/demo/文档/周报` /goal ./dir/ `cat /tmp/work.md`',
    'https://example.org/a.md?url=/tmp/b.txt file:///tmp/c.md //host/file.xlsx `\\\\host\\folder\\d.md`',
    '```sh\ncat /tmp/secret.md\n```\n~~~md\n/a.md\n~~~\n    /code.md',
    '[网站](https://example.org/a.md) [`/a.md`](https://example.org) ![图](/tmp/a.png)',
    '[隐藏](javascript:alert(1)) [远程](//host/sheet.xlsx) [bad](%00/tmp/b.txt)',
  ]
  for (const example of skip) assert.deepEqual(fileReferences(example), [], example)
})

test('preserves Markdown and native produced-file resolution, encoding each new destination once', () => {
  const existing = '[清单](/work/list.md) and `out/a.txt`'
  const mentions = { resolve: value => value === 'out/a.txt' ? { title: '/team/out/a.txt' } : undefined }
  const result = linkReplyFiles(existing + '，文件：`/文档/周 报(一)/表.xlsx`。/work/a.py#L4', mentions)
  assert.equal(result, existing + '，文件：[表.xlsx](/%E6%96%87%E6%A1%A3/%E5%91%A8%20%E6%8A%A5%28%E4%B8%80%29/%E8%A1%A8.xlsx)。[a.py#L4](/work/a.py#L4)')
  assert.equal(linkReplyFiles(result, mentions), result)
})
