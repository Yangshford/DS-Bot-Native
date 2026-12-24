import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { sidebarOrderCss } from '../../src/client/native-display.js'

test('sidebar keeps the dock above Bots and groups without competing for the workspace anchor', async t => {
  const browser = await chromium.launch({ headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent(`<style>section{display:flex;flex-direction:column}</style>
    <section><div data-slot="sidebar.workspaces">Workspace</div><div class="bt-native-team">Bots<br>Groups</div></section>
    <section><div data-co-team-sidebar>Other</div></section>`)
  await page.addStyleTag({ content: sidebarOrderCss })
  const order = () => page.locator('section').first().evaluate(node =>
    [...node.children].sort((a, b) => a.offsetTop - b.offsetTop).map(el => el.textContent))
  assert.deepEqual(await order(), ['BotsGroups', 'Workspace'])
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => {
      const dock = document.createElement('div')
      dock.dataset.coTeamSidebar = ''
      dock.textContent = 'Co-Team'
      document.querySelector('[data-slot]').before(dock)
    })
    assert.deepEqual(await order(), ['Co-Team', 'BotsGroups', 'Workspace'])
    assert.equal(await page.locator('[data-co-team-sidebar] + [data-slot]').count(), 1)
    assert.equal(await page.locator('section:last-child > div').evaluate(el => getComputedStyle(el).order), '0')
    await page.locator('[data-co-team-sidebar]').first().evaluate(el => el.remove())
    assert.deepEqual(await order(), ['BotsGroups', 'Workspace'])
  }
})
