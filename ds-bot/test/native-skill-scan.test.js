import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { roleSkills } from '../src/host/role-skills.js'

test('role skills combine cold Bot catalog with known local roots only, without prompt content', async t => {
  const home = await mkdtemp(join(tmpdir(), 'role-skills-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  for (const folder of ['.dsh', '.agents', 'unrelated']) {
    const path = join(home, folder, 'skills', 'qa')
    await mkdir(path, { recursive: true })
    await writeFile(join(path, 'SKILL.md'), 'never return this')
  }
  if (process.platform !== 'win32') await symlink(join(home, '.agents/skills/qa'), join(home, '.agents/skills/link'))
  const rt = { dshHome: join(home, '.dsh'), load: async () => {}, botOf: id => id === 'qa', chatOf: () => 'part',
    ctx: { sessionSkillCatalog: { list: async ({ sessionId }) => {
      assert.equal(sessionId, 'part')
      return { skills: [{ name: 'qa', path: home }, { name: 'report', modelInvocable: false }] }
    } } } }
  const scan = botId => roleSkills(rt, { botId }, undefined, home)
  assert.deepEqual(await scan('qa'), { partial: false, skills: [
    { name: 'qa', sources: ['.agents', 'DSH', 'session'] }, { name: 'report', sources: ['manual'] },
  ] })
  await assert.rejects(scan('other'))
  delete rt.ctx.sessionSkillCatalog
  assert.equal((await scan('qa')).partial, true)
  assert.equal((await scan()).skills.length, 1)
})
