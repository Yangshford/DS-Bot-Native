import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { DSH_CONVERSATION_CSS } from '../../src/client/styles-dsh.js'

test('a chained sender stays visible and the outgoing bubble follows the dark theme', async t => {
  const browser = await chromium.launch({ headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent(`<style>
    body{--bt-main:rgb(20,20,20);--bt-ink:white;--bt-accent:blue;--bt-user:white}
    .bt-group-msg[data-chain-prev]>.bt-group-name{display:none}
    body:not([data-bt-layout=flat]) .bt-group-msg[data-chain-next] .bt-lead{visibility:hidden}
  </style><body data-ds-dark-theme data-bt-layout="bubble">
    <div data-chat-flow><div class="bt-group-msg" data-chain-prev data-chain-next>
      <span class="bt-group-name"><button class="bt-lead">avatar</button>Writer</span></div>
      <div class="bt-uhost"><div class="_bubble">hello</div></div>
    </div></body>`)
  await page.addStyleTag({ content: DSH_CONVERSATION_CSS })
  const color = () => page.locator('._bubble').evaluate(el => getComputedStyle(el).backgroundColor)
  for (const layout of ['flat', 'bubble']) {
    await page.evaluate(value => { document.body.dataset.btLayout = value }, layout)
    assert.ok(await page.locator('.bt-lead').isVisible())
    assert.notEqual(await color(), 'rgb(255, 255, 255)')
  }
  await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
  assert.equal(await color(), 'rgb(255, 255, 255)')
})
