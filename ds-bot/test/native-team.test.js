import test from 'node:test'
import assert from 'node:assert/strict'
import { teamSnapshot } from '../src/client/native-team.js'

test('public waits are deduplicated, scoped to members and cleared on refresh', () => {
  const entries = ['pm', 'dev', 'qa'].map(id => ({ id, state: 'idle' }))
  const jobs = ['dev', 'qa', 'dev', 'absent', 'pm'].map(botId => ({ botId, waitingCallerId: 'pm' }))
  jobs.push({ botId: 'dev' }, { botId: 'qa', waitingCallerId: 'absent' })
  const snapshot = teamSnapshot({}, entries, jobs)
  assert.deepEqual([...snapshot.members.get('pm').waitingFor], ['dev', 'qa'])
  assert.deepEqual(snapshot.counts, { waiting: 1, work: 0, ask: 0, idle: 2 })
  assert.equal(teamSnapshot({}, entries).members.get('pm').state, 'idle')
})

test('execution and approval take precedence while the reply dependency stays visible', () => {
  const entries = [{ id: 'pm', state: 'work' }, { id: 'dev', state: 'ask' }, { id: 'qa', state: 'idle' }]
  const jobs = [{ botId: 'dev', waitingCallerId: 'pm' }, { botId: 'qa', waitingCallerId: 'dev' }]
  const team = teamSnapshot({}, entries, jobs)
  assert.deepEqual(team.counts, { waiting: 0, work: 1, ask: 1, idle: 1 })
  assert.ok(team.members.get('dev').waitingFor.has('qa'))
  assert.equal(team.total, 0)
})

test('group task counts exclude cancellations and never imply a running session', () => {
  const tasks = ['active', 'review', 'blocked', 'done', 'done', 'cancelled'].map(status => ({ botId: 'dev', status }))
  const team = teamSnapshot({ tasks }, [{ id: 'dev', state: 'idle' }])
  assert.equal(team.total, 5)
  assert.deepEqual(team.tasks, { done: 2, active: 1, review: 1, blocked: 1 })
  assert.equal(team.counts.idle, 1)
})
