import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { keepThreadWheel } from '../../src/client/native-threads.js'

test('a workspace wheel handler cannot swallow native thread scrolling or break zoom', async t => {
  const browser = await chromium.launch({ headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent('<aside><section style="height:200px;overflow:auto"><div style="height:1200px">Bots</div></section></aside>')
  await page.addScriptTag({ content: 'document.querySelector("section").addEventListener("wheel", ' + keepThreadWheel.toString() + ', {passive:true})' })
  await page.evaluate(() => {
    document.querySelector('aside').addEventListener('wheel', e => e.preventDefault(), { passive: false })
  })
  await page.mouse.move(60, 50)
  await page.mouse.wheel(0, 1200)
  await page.waitForFunction(() => document.querySelector('section').scrollTop === 1000, null, { timeout: 3000 })
  const results = await page.evaluate(() => {
    const row = document.querySelector('section div')
    const send = ctrlKey => row.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, bubbles: true, cancelable: true, ctrlKey }))
    const zoom = send(true)
    row.style.height = '20px'
    return [zoom, send(false)]
  })
  assert.deepEqual(results, [false, false])
})
