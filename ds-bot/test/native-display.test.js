import test from 'node:test'
import assert from 'node:assert/strict'
import { displayOptions, duplicateRows, duplicateCss } from '../src/client/native-display.js'

test('chat width defaults to wide on upgrade and only persists supported choices', () => {
  for (const chatWidth of ['standard', 'wide', 'full']) assert.equal(displayOptions({ chatWidth }).chatWidth, chatWidth)
  for (const chatWidth of [undefined, true, 'toString', '__proto__', '3000px']) assert.equal(displayOptions({ chatWidth }).chatWidth, 'wide')
})

test('sidebar preferences migrate independently of chat typography', () => {
  const prefs = displayOptions({ previews: false, lowPower: false })
  assert.equal(prefs.previews, false)
  assert.equal(prefs.lowPower, false)
  assert.equal(prefs.hideDuplicates, true)
  assert.equal(prefs.bubbles, true)
  assert.equal(displayOptions({ bubbles: false }).bubbles, false)
  assert.equal(prefs.fontSize, 0)
  assert.equal(displayOptions({ ...prefs, fontSize: 19 }).fontSize, 19)
  for (const fontSize of [true, '16', '14px', 11, 25, 16.5]) assert.equal(displayOptions({ fontSize }).fontSize, 0)
})

test('hide only known Bot rows and dedicated workspaces without ordinary sessions', () => {
  const roster = { ready: true, byId: { bot: {}, earlier: {} }, roomsById: { room: {} } }
  const catalog = { items: [
    { workspaceId: 'only', path: '/home/test/.dsh/bot/workspace', sessionIds: ['bot', 'room'] },
    { workspaceId: 'mixed', path: 'C:\\Test\\bot\\workspace', sessionIds: ['earlier', 'user'] },
    { workspaceId: 'project', path: '/home/test/project', sessionIds: ['bot'] },
    { workspaceId: 'empty', path: '/tmp/bot/workspace', sessionIds: [] },
  ] }
  assert.equal(duplicateCss({ ...roster, ready: false }, catalog), '')
  assert.deepEqual(duplicateRows(roster, catalog).folders, ['only'])
  const css = duplicateCss(roster, catalog)
  assert.ok(css.startsWith('[data-slot="sidebar.workspaces"] '))
  for (const id of ['bot', 'earlier', 'room']) assert.ok(css.includes('session:' + id))
  assert.doesNotMatch(css, /session:user|workspace:mixed|workspace:project/)
  assert.ok(!duplicateCss({ ...roster, byId: { '"]){color:red}': {} } }, catalog).includes('color:red'))
})
