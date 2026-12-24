import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { DSH_CONVERSATION_CSS } from '../../src/client/styles-dsh.js'
import { chatWidths } from '../../src/client/native-display.js'

test('Bot group messages and the composer follow the chosen width inside the available pane', async t => {
  const browser = await chromium.launch({ headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  await page.setContent(`<style>[data-chat-flow]{max-width:640px} [data-composer-card]{max-width:748px}</style>
    <main data-slot="main.conversation">
      <div data-chat-flow><div class="bt-group-msg">Group</div></div>
      <div data-composer-card></div>
    </main>
    <aside data-chat-flow>Unrelated view</aside>`)
  await page.addStyleTag({ content: DSH_CONVERSATION_CSS })
  for (const [width, expected] of [['standard', 880], ['wide', 1120], ['full', 1500]]) {
    for (const pane of [1500, 975, 420]) {
      const actual = await page.evaluate(([limit, available]) => {
        document.body.style.setProperty('--bt-reading-width', limit)
        document.querySelector('main').style.width = available + 'px'
        return [...document.querySelectorAll('.bt-group-msg,[data-composer-card],aside')].map(node => node.offsetWidth)
      }, [chatWidths[width], pane])
      assert.deepEqual(actual, [Math.min(expected, pane), Math.min(expected, pane), 640])
    }
  }
})
