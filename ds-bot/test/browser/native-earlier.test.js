import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { captureEarlierAnchor, restoreEarlierAnchor } from '../../src/client/earlier-anchor.js'

test('prepending older parts keeps the reading position even with a growing live tail', async t => {
  const browser = await chromium.launch({ headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.addScriptTag({ content: [captureEarlierAnchor, restoreEarlierAnchor].join('\n') })
  for (const mode of ['none', 'auto']) {
    const drift = await page.evaluate(overflowAnchor => {
      document.body.innerHTML = '<main style="overflow:auto;height:240px"><section><div style="height:650px"></div><p>Reading</p></section><footer style="height:900px"></footer></main>'
      const scroller = document.querySelector('main')
      const feed = document.querySelector('section')
      const row = document.querySelector('p')
      scroller.style.overflowAnchor = overflowAnchor
      scroller.scrollTop = 580
      const start = row.getBoundingClientRect().top
      for (let i = 0; i < 10; ++i) {
        const anchor = window.captureEarlierAnchor(scroller, feed)
        feed.insertAdjacentHTML('afterbegin', '<div style="height:175px">Earlier</div>')
        scroller.lastChild.style.height = (1100 + i * 100) + 'px'
        window.restoreEarlierAnchor(anchor)
      }
      return Math.abs(row.getBoundingClientRect().top - start)
    }, mode)
    assert.ok(drift <= 1, mode + ' drift ' + drift)
  }
})
